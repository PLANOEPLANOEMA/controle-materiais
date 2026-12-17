import type { Block, Line } from "tesseract.js";

export type ExtractedField = {
  value: string;
  confidence: number;
  evidence?: { label: string; top: number; left: number; width: number; height: number; pageIndex?: number };
};
export type ExtractedNfse = Record<string, ExtractedField | undefined>;

type OcrLine = { text: string; confidence: number; top: number; left: number; width: number; height: number };
type FocusedFieldRead = Pick<ExtractedField, "value" | "confidence" | "evidence">;
type FocusedNfseReads = Partial<Record<"numero" | "competencia" | "emissao" | "valor_operacao" | "valor_total" | "local_prestacao", FocusedFieldRead>>;
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();

function linesFromBlocks(blocks: Block[] | null, imageWidth: number, imageHeight: number): OcrLine[] {
  return (blocks ?? []).flatMap((block) => block.paragraphs.flatMap((paragraph) => paragraph.lines)).map((line: Line) => ({
    text: line.text.trim(), confidence: line.confidence,
    top: Math.max(0, line.bbox.y0 / imageHeight * 100),
    left: Math.max(0, line.bbox.x0 / imageWidth * 100),
    width: Math.max(1, (line.bbox.x1 - line.bbox.x0) / imageWidth * 100),
    height: Math.max(1, (line.bbox.y1 - line.bbox.y0) / imageHeight * 100),
  }));
}
function parsed(value: string | undefined, line: OcrLine | undefined, label: string): ExtractedField | undefined {
  const cleaned = value?.replace(/^[\s:;|–—-]+|[\s|]+$/g, "").trim();
  if (!cleaned || !line) return undefined;
  return { value: cleaned, confidence: Math.max(0, Math.min(100, line.confidence)), evidence: { label, top: line.top, left: line.left, width: line.width, height: line.height } };
}
function findIndex(lines: OcrLine[], pattern: RegExp, from = 0) {
  for (let i = Math.max(0, from); i < lines.length; i++) if (pattern.test(normalize(lines[i].text))) return i;
  return -1;
}
function validCnpj(value: string) {
  const d = value.replace(/\D/g, "");
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const calc = (s: string, weights: number[]) => { const n = [...s].reduce((sum, x, i) => sum + Number(x) * weights[i], 0) % 11; return n < 2 ? 0 : 11 - n; };
  const a = calc(d.slice(0, 12), [5,4,3,2,9,8,7,6,5,4,3,2]);
  const b = calc(d.slice(0, 12) + a, [6,5,4,3,2,9,8,7,6,5,4,3,2]);
  return d.endsWith(`${a}${b}`);
}
export function hasInssRetention(value: string) {
  const normalized = normalize(value);
  if (!/\bINSS\b|CONTRIBUICAO PREVIDENCIARIA/.test(normalized) || !/RETID[OA]|RETENCAO/.test(normalized) || /NAO\s+RETID[OA]|SEM\s+RETENCAO/.test(normalized)) return false;
  const positiveAmounts = [...value.matchAll(/R\$\s*([\d.,-]+)/gi)].some((match) => {
    const amount = Number(match[1].replace(/\./g, "").replace(",", "."));
    return Number.isFinite(amount) && amount > 0;
  });
  const positiveRates = [...value.matchAll(/([\d.,]+)\s*%/g)].some((match) => Number(match[1].replace(",", ".")) > 0);
  return positiveAmounts || positiveRates;
}
function formatCnpj(value: string) { const d = value.replace(/\D/g, ""); return `${d.slice(0,2)}.${d.slice(2,5)}.${d.slice(5,8)}/${d.slice(8,12)}-${d.slice(12)}`; }

export function parseNfseOcr(text: string, blocks: Block[] | null, imageWidth: number, imageHeight: number, focusedCnpjs: Record<string, { value: string; confidence: number }> = {}, focusedReads: FocusedNfseReads = {}): ExtractedNfse {
  const lines = linesFromBlocks(blocks, imageWidth, imageHeight);
  const headerIndex = findIndex(lines, /NUMERO DA NFS E|NUMERO DA NFS|NUMERO DA NOTA/);
  const headerValueLine = headerIndex >= 0 ? lines[headerIndex + 1] : undefined;
  const headerDates = headerValueLine?.text.match(/\b\d{2}[/. -]\d{2}[/. -]\d{4}(?:\s+\d{2}:\d{2}:\d{2})?\b/g) ?? [];
  const rawHeaderMatch = text.split(/\r?\n/).map((line) => line.match(/^\s*(\d{1,12})\s+(\d{2}[/. -]\d{2}[/. -]\d{4})\s+(\d{2}[/. -]\d{2}[/. -]\d{4})\s+(\d{2}:\d{2}:\d{2})\b/)).find(Boolean);
  const rawHeaderField = (value: string | undefined, focused: FocusedFieldRead | undefined) => value ? { value, confidence: focused?.confidence ?? headerValueLine?.confidence ?? 70, evidence: focused?.evidence } : undefined;
  const number = rawHeaderMatch ? rawHeaderField(rawHeaderMatch[1], focusedReads.numero) : focusedReads.numero ?? parsed(headerValueLine?.text.match(/^\s*(\d{1,12})\b/)?.[1], headerValueLine, "Número da NFS-e");
  const competence = rawHeaderMatch ? rawHeaderField(rawHeaderMatch[2], focusedReads.competencia) : focusedReads.competencia ?? parsed(headerDates[0], headerValueLine, "Competência");
  const issue = rawHeaderMatch ? rawHeaderField(`${rawHeaderMatch[3]} ${rawHeaderMatch[4]}`, focusedReads.emissao) : focusedReads.emissao ?? parsed(headerDates.find((date) => date.includes(":")) ?? headerDates[1], headerValueLine, "Data de emissão");
  const dueIndex = findIndex(lines, /VENCIMENTO/);
  const dueWindow = dueIndex >= 0 ? lines.slice(dueIndex, dueIndex + 3) : [];
  const dueLine = dueWindow.find((line) => /\b\d{2}[/. -]\d{2}[/. -]\d{2,4}\b/.test(line.text));
  const dueLabelLine = dueWindow.find((line) => /VENCIMENTO/.test(normalize(line.text)) && /\b\d{2}[/. -]\d{2}[/. -]\d{2,4}\b/.test(line.text));
  const dueValue = (dueLabelLine ?? dueLine)?.text.match(/\b\d{2}[/. -]\d{2}[/. -]\d{2,4}\b/)?.[0];
  const due = parsed(dueValue, dueLabelLine ?? dueLine, "Vencimento");

  const providerAnchor = findIndex(lines, /PRESTADOR FORNECEDOR/);
  const tomadorAnchor = findIndex(lines, /TOMADOR ADQUIRENTE/);
  const cnpjPattern = /\d{2}[.,\s]?\d{3}[.,\s]?\d{3}[\/\s]?\d{4}[-\s]?\d{1,2}/;
  const cnpjLineIn = (start: number, end: number) => lines.slice(Math.max(0, start), end < 0 ? lines.length : end).find((line) => cnpjPattern.test(line.text));
  const providerCnpjLine = providerAnchor >= 0 && tomadorAnchor > providerAnchor ? cnpjLineIn(providerAnchor, tomadorAnchor) : undefined;
  const tomadorCnpjLine = tomadorAnchor >= 0 ? cnpjLineIn(tomadorAnchor + 1, findIndex(lines, /SERVICO PRESTADO/, tomadorAnchor + 1)) : undefined;
  const cnpjFrom = (line: OcrLine | undefined, label: string, fieldId: string) => {
    const wholePageCandidate = line?.text.match(cnpjPattern)?.[0];
    const focusedCandidate = focusedCnpjs[fieldId]?.value.match(cnpjPattern)?.[0];
    const wholeDigits = wholePageCandidate?.replace(/\D/g, "") ?? "";
    const candidate = wholeDigits.length < 14 && focusedCandidate?.replace(/\D/g, "").length === 14 ? focusedCandidate : wholePageCandidate;
    if (!candidate || !line) return undefined;
    const digits = candidate.replace(/\D/g, "");
    const result = parsed(formatCnpj(candidate), line, label);
    if (!result) return undefined;
    // Keep what OCR actually saw, even when a digit is uncertain; force human review rather than hiding a visible identifier.
    const confidence = focusedCandidate === candidate ? focusedCnpjs[fieldId].confidence : result.confidence;
    return { ...result, confidence: validCnpj(candidate) ? confidence : Math.min(confidence, 65), value: digits.length < 14 ? `${result.value} (leitura parcial)` : result.value };
  };

  const nameAnchors = lines.map((line, index) => ({ line, index })).filter(({ line }) => /NOME EMPRESARIAL|RAZAO SOCIAL/.test(normalize(line.text)));
  const cleanName = (item: typeof nameAnchors[number] | undefined, label: string) => {
    if (!item) return undefined;
    for (let i = item.index + 1; i < Math.min(lines.length, item.index + 4); i++) {
      const raw = lines[i].text.trim();
      if (!raw || /^(ENDERECO|CNPJ|CPF|MUNICIPIO|TELEFONE|EMAIL)\b/i.test(normalize(raw))) continue;
      const clean = raw.split(/\s+(?:S[AÃ]O PAULO|RIO DE JANEIRO|BELO HORIZONTE)\s*\//i)[0].split(/\s+\d{2}[.,]\d{4,}/)[0].split(/\s+\|/)[0].trim();
      if (clean.length >= 5 && clean.length <= 100) return parsed(clean, lines[i], label);
    }
    return undefined;
  };
  const providerNameAnchor = nameAnchors.find(({ index }) => index > providerAnchor && (tomadorAnchor < 0 || index < tomadorAnchor));
  const tomadorNameAnchor = nameAnchors.find(({ index }) => index > tomadorAnchor && tomadorAnchor >= 0);

  const simplesIndex = findIndex(lines, /SIMPLES NACIONAL/);
  const simplesLine = simplesIndex >= 0 ? lines.slice(simplesIndex, simplesIndex + 6).find((line) => /OPTANTE|NAO OPTANTE/.test(normalize(line.text))) : undefined;
  const providerText = text.split(/TOMADOR/i)[0];
  const simplesRaw = providerText.match(/(?:NAO\s+)?OPTANTE\s*[-–—][^\n|]*/i)?.[0];
  const simplesText = simplesLine?.text.split(/\|/)[0].replace(/^.*?SIMPLES NACIONAL\s*/i, "").trim() || simplesLine?.text.split(/\|/)[0].trim() || simplesRaw;
  const simples = parsed(simplesText, simplesLine ?? (simplesRaw ? lines.find((line) => normalize(line.text).includes(normalize(simplesRaw.slice(0, 18)))) : undefined), "Indicação do Simples");

  const serviceAnchor = findIndex(lines, /SERVICO PRESTADO/);
  const serviceEnd = findIndex(lines, /TRIBUTACAO MUNICIPAL/, serviceAnchor + 1);
  const serviceLines = lines.slice(serviceAnchor >= 0 ? serviceAnchor : 0, serviceEnd >= 0 ? serviceEnd : undefined);
  const codeLine = serviceLines.find((line) => /\d{2}\.\d{2}\.\d{2}/.test(line.text));
  const code = parsed(codeLine?.text.match(/\d{2}\.\d{2}\.\d{2}/)?.[0], codeLine, "Código de serviço");
  const descriptionHeader = findIndex(lines, /DESCRICAO|DECORICAO/, serviceAnchor >= 0 ? serviceAnchor : 0);
  const descriptionCandidates = descriptionHeader >= 0 ? lines.slice(descriptionHeader + 1, Math.min(lines.length, descriptionHeader + 4)) : serviceLines.filter((line) => line.text.length > 45 && !/NFSE NAC|CODIGO|MUNICIPIO/.test(normalize(line.text)));
  const descriptionLines = descriptionCandidates.map((line) => ({ ...line, text: line.text.replace(/\s+(?:EMISS[ÃA]O|VENCIMENTO)\b.*$/i, "").trim() })).filter((line) => line.text.length > 12 && !/TRIBUTACAO|RETENCAO|VENCIMENTO|EMISSAO/.test(normalize(line.text)));
  let description = descriptionLines.length ? parsed(descriptionLines.map((line) => line.text).join(" ").slice(0, 600), descriptionLines[0], "Descrição do serviço") : undefined;
  if (!description) {
    const rawDescription = text.split(/\r?\n/).find((line) => /^\s*REVISAO DO\b/i.test(normalize(line)));
    const cleaned = rawDescription?.replace(/\s+(?:EMISS[ÃA]O|VENCIMENTO)\b.*$/i, "").trim();
    const sectionLine = serviceLines.find((line) => line.top > (lines[serviceAnchor]?.top ?? 0) && line.top < (lines[serviceEnd]?.top ?? 100) && line.text.length > 20);
    if (cleaned && sectionLine) description = { value: cleaned.slice(0, 600), confidence: Math.max(0, Math.min(100, sectionLine.confidence)), evidence: { label: "Descrição do serviço", top: Math.min(...serviceLines.map((line) => line.top)), left: Math.min(...serviceLines.map((line) => line.left)), width: Math.max(...serviceLines.map((line) => line.left + line.width)) - Math.min(...serviceLines.map((line) => line.left)), height: Math.max(...serviceLines.map((line) => line.top + line.height)) - Math.min(...serviceLines.map((line) => line.top)) } };
  }

  const serviceStart = serviceAnchor >= 0 ? serviceAnchor : lines.length;
  const addressIndex = findIndex(lines, /ENDERECO/, tomadorAnchor >= 0 ? tomadorAnchor : 0);
  const addressLine = (addressIndex >= 0 ? lines.slice(addressIndex + 1, Math.min(serviceStart, addressIndex + 5)) : lines.slice(tomadorAnchor >= 0 ? tomadorAnchor + 1 : 0, serviceStart)).find((line) => /[A-ZÀ-Ú].*,\s*\d+/.test(line.text) && line.text.length > 8 && line.text.length < 120);
  const address = parsed(addressLine?.text.replace(/\s*\|.*$/, ""), addressLine, "Endereço do tomador");
  const serviceLocationLine = lines.find((line) => /\b(?:BARUERI|SAO PAULO)\s*[-/]\s*SP\b/i.test(line.text))
    ?? lines.slice(serviceAnchor >= 0 ? serviceAnchor : 0, serviceAnchor >= 0 ? serviceAnchor + 12 : 12).find((line) => /\b[A-ZÀ-Ú][A-ZÀ-Ú .'-]{2,}\s*[-/]\s*[A-Z]{2}\b/.test(line.text));
  const serviceLocation = parsed(serviceLocationLine?.text.match(/\b([A-ZÀ-Ú][A-ZÀ-Ú .'-]{2,}\s*[-/]\s*[A-Z]{2})\b/i)?.[1], serviceLocationLine, "Local da prestação") ?? focusedReads.local_prestacao;

  const cnoIndex = findIndex(lines, /(?:NUMERO DO )?CNO/);
  const cnoLine = cnoIndex >= 0 ? lines.slice(cnoIndex, cnoIndex + 3).find((line) => /\d{8,14}/.test(line.text) && !/CNO/.test(normalize(line.text))) : undefined;
  const cno = parsed(cnoLine?.text.match(/\b\d{8,14}\b/)?.[0], cnoLine, "CNO da obra");
  const workRegistrationIndex = findIndex(lines, /INSCRICAO (?:MUNICIPAL )?(?:DA )?OBRA|INSCRICAO DE OBRAS/);
  const workRegistrationLine = workRegistrationIndex >= 0 ? lines.slice(workRegistrationIndex, workRegistrationIndex + 3).find((line) => line !== lines[workRegistrationIndex] && /[A-Z0-9]/i.test(line.text)) : undefined;
  const workRegistration = parsed(workRegistrationLine?.text, workRegistrationLine, "Inscrição da obra");
  const workAddressIndex = findIndex(lines, /ENDERECO DA OBRA|LOCAL DA OBRA/);
  const workAddressLine = workAddressIndex >= 0 ? lines.slice(workAddressIndex + 1, workAddressIndex + 4).find((line) => line.text.length > 8) : undefined;
  const workAddress = parsed(workAddressLine?.text, workAddressLine, "Endereço da obra");

  const amountLines = lines.filter((line) => line.top > 65 && /R\$\s*[\d.,]+/.test(line.text));
  const currency = (line: OcrLine | undefined) => line?.text.match(/R\$\s*[\d.]+,\d{2}/)?.[0]?.replace(/\s/g, "");
  const totalLabelIndex = findIndex(lines, /VALOR TOTAL DA NF(?:S| E)?/);
  const totalLine = amountLines.find((line) => /VALOR TOTAL DA NFS/.test(normalize(line.text))) ?? (totalLabelIndex >= 0 ? amountLines.find((line) => line.top > lines[totalLabelIndex].top && line.top < lines[totalLabelIndex].top + 5) : undefined);
  const operationLabelIndex = findIndex(lines, /VALOR DA OPER|VALOR DO SERVICO|VALOR.*SERVICO/);
  const operationLine = amountLines.find((line) => /VALOR DO SERVICO|VALOR DA OPER|VALOR.*SERVICO/.test(normalize(line.text))) ?? (operationLabelIndex >= 0 ? amountLines.find((line) => line.top > lines[operationLabelIndex].top && line.top < lines[operationLabelIndex].top + 5) : undefined);
  const servicePrice = text.match(/PRE[CÇ]O\s+VENDA\s*:?\s*(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/i)?.[1];
  const operation = servicePrice && focusedReads.valor_operacao
    ? { ...focusedReads.valor_operacao, value: `R$ ${servicePrice}` }
    : focusedReads.valor_operacao ?? parsed(currency(operationLine), operationLine, "Valor da operação");
  const total = focusedReads.valor_total ?? parsed(currency(totalLine), totalLine, "Valor líquido da NFS-e");

  const retentionLines = lines.filter((line) => /INSS|ISSQN|IRRF|PIS|COFINS|CSLL|RETENCAO PREVIDENCIARIA|CONTRIBUICAO PREVIDENCIARIA/.test(normalize(line.text)) && /R\$|%|RETID[OA]|RETENCAO/.test(normalize(line.text)));
  const retentionTotal = text.match(/TOTAL DAS RETEN[ÇC][ÕO]ES[\s\S]{0,120}?\bR[$S]\s*([\d.]+,\d{2})/i)?.[1];
  const retentionTotalLine = lines.find((line) => /TOTAL DAS RETEN/.test(normalize(line.text)));
  const retention = retentionTotal
    ? parsed(`R$ ${retentionTotal}`, retentionTotalLine, "Total de retenções") ?? { value: `R$ ${retentionTotal}`, confidence: 70 }
    : parsed(retentionLines.map((line) => line.text).join(" | "), retentionLines[0], "Retenções tributárias");
  const complementIndex = findIndex(lines, /COMPLEMEN/);
  const complementLine = complementIndex >= 0 ? lines.slice(complementIndex + 1, complementIndex + 4).find((line) => line.text.length > 20) : lines.find((line) => /LEI Nº?\s*12[., ]?741|TOTAIS APROXIMADOS DOS TRIBUTOS/i.test(line.text));
  const complement = parsed(complementLine?.text, complementLine, "Informações complementares");

  return { numero: number, competencia: competence, emissao: issue, vencimento: due, prestador_nome: cleanName(providerNameAnchor, "Prestador"), prestador_cnpj: cnpjFrom(providerCnpjLine, "CNPJ do prestador", "prestador_cnpj"), simples, tomador_nome: cleanName(tomadorNameAnchor, "Tomador"), tomador_cnpj: cnpjFrom(tomadorCnpjLine, "CNPJ do tomador", "tomador_cnpj"), tomador_endereco: address, codigo: code, local_prestacao: serviceLocation, descricao: description, cno, inscricao_obra: workRegistration, endereco_obra: workAddress, valor_operacao: operation, valor_total: total, retencoes: retention, info_tributos: complement, rawText: { value: text.trim(), confidence: 100 } };
}
