import { useEffect, useRef, useState, type ClipboardEvent } from "react";
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  ClipboardPaste,
  CloudUpload,
  FileImage,
  FileText,
  Focus,
  Info,
  Minus,
  Pencil,
  Plus,
  LogOut,
  RotateCcw,
  ScanLine,
  ShieldAlert,
} from "lucide-react";
import { createWorker, PSM, type Block } from "tesseract.js";
import { hasInssRetention, parseNfseOcr, type ExtractedField } from "@/lib/nfse-ocr";
import { useAuth } from "@/_core/hooks/useAuth";

const ASSET_BASE = import.meta.env.BASE_URL;
const EXAMPLE_IMAGE = `${ASSET_BASE}assets/nfse-exemplo.png`;
async function renderPdfPages(file: File) {
  const [pdfjsLib, pdfWorker] = await Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker.default;
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  if (pdf.numPages > 10) throw new Error("Este PDF tem mais de 10 páginas. Envie um arquivo com até 10 páginas para manter a leitura rápida neste navegador.");
  const urls: string[] = [];
  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(2.2, 2400 / Math.max(baseViewport.width, baseViewport.height));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext("2d", { alpha: false });
      if (!context) throw new Error("Não foi possível renderizar uma página do PDF.");
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Não foi possível preparar uma página do PDF.")), "image/png"));
      urls.push(URL.createObjectURL(blob));
      canvas.width = 0;
      canvas.height = 0;
    }
    return urls;
  } catch (error) {
    urls.forEach((url) => URL.revokeObjectURL(url));
    throw error;
  } finally {
    await pdf.destroy();
  }
}

type Field = {
  id: string;
  label: string;
  value: string;
  status: "claro" | "revisar" | "nao-localizado" | "nao-aplicavel";
  evidence?: { label: string; top: number; left: number; width: number; height: number; pageIndex?: number };
  multiline?: boolean;
};

type Group = { id: string; title: string; icon: typeof FileText; fields: Field[] };

function prepareImageForOcr(image: HTMLImageElement) {
  const scale = Math.min(4, Math.max(2, 2200 / image.naturalWidth));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Não foi possível preparar a imagem para o OCR.");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const gray = Math.round(pixels.data[i] * 0.299 + pixels.data[i + 1] * 0.587 + pixels.data[i + 2] * 0.114);
    const contrast = Math.max(0, Math.min(255, (gray - 128) * 1.25 + 128));
    pixels.data[i] = contrast;
    pixels.data[i + 1] = contrast;
    pixels.data[i + 2] = contrast;
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
}

function findCnpjWord(blocks: Block[] | null, fieldId: "prestador_cnpj" | "tomador_cnpj", imageWidth: number, imageHeight: number) {
  const lines = (blocks ?? []).flatMap((block) => block.paragraphs.flatMap((paragraph) => paragraph.lines));
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  const provider = lines.findIndex((line) => /PRESTADOR\s*[/|]?\s*FORNECEDOR/.test(normalize(line.text)));
  const tomador = lines.findIndex((line) => /TOMADOR\s*[/|]?\s*ADQUIRENTE/.test(normalize(line.text)));
  const service = lines.findIndex((line) => /SERVICO\s+PRESTADO/.test(normalize(line.text)));
  const start = fieldId === "prestador_cnpj" ? Math.max(0, provider) : Math.max(0, tomador);
  const end = fieldId === "prestador_cnpj" ? (tomador > start ? tomador : lines.length) : (service > start ? service : lines.length);
  const segment = lines.slice(start, end);
  const label = segment.flatMap((line) => line.words).find((word) => /CNPJ|CPF/.test(normalize(word.text)));
  const candidates = segment.flatMap((line) => line.words).filter((word) => word.text.replace(/\D/g, "").length >= 11);
  if (!label || !candidates.length) return undefined;
  const labelX = (label.bbox.x0 + label.bbox.x1) / 2;
  const labelY = (label.bbox.y0 + label.bbox.y1) / 2;
  return candidates
    .filter((word) => Math.abs((word.bbox.x0 + word.bbox.x1) / 2 - labelX) <= imageWidth * 0.22 && Math.abs((word.bbox.y0 + word.bbox.y1) / 2 - labelY) <= imageHeight * 0.05)
    .sort((a, b) => {
      const score = (word: typeof a) => Math.abs((word.bbox.x0 + word.bbox.x1) / 2 - labelX) / imageWidth + Math.abs((word.bbox.y0 + word.bbox.y1) / 2 - labelY) / imageHeight;
      return score(a) - score(b);
    })[0];
}

function enlargeWordCrop(image: HTMLCanvasElement, bbox: { x0: number; y0: number; x1: number; y1: number }) {
  const width = bbox.x1 - bbox.x0;
  const height = bbox.y1 - bbox.y0;
  const padX = Math.max(8, width * 0.12);
  const padY = Math.max(8, height * 0.35);
  const sx = Math.max(0, bbox.x0 - padX);
  const sy = Math.max(0, bbox.y0 - padY);
  const sw = Math.min(image.width - sx, width + 2 * padX);
  const sh = Math.min(image.height - sy, height + 2 * padY);
  const scale = 4;
  const crop = document.createElement("canvas");
  crop.width = Math.ceil(sw * scale);
  crop.height = Math.ceil(sh * scale);
  const context = crop.getContext("2d");
  if (!context) return undefined;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, crop.width, crop.height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, sx, sy, sw, sh, 0, 0, crop.width, crop.height);
  return crop;
}

type OcrRegion = { left: number; top: number; width: number; height: number; label: string };

function cropImageRegion(image: HTMLCanvasElement, region: OcrRegion, scale = 2) {
  const sx = Math.max(0, Math.round(region.left * image.width));
  const sy = Math.max(0, Math.round(region.top * image.height));
  const sw = Math.max(1, Math.min(image.width - sx, Math.round(region.width * image.width)));
  const sh = Math.max(1, Math.min(image.height - sy, Math.round(region.height * image.height)));
  const crop = document.createElement("canvas");
  crop.width = Math.round(sw * scale);
  crop.height = Math.round(sh * scale);
  const context = crop.getContext("2d", { willReadFrequently: true });
  if (!context) return undefined;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, crop.width, crop.height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, sx, sy, sw, sh, 0, 0, crop.width, crop.height);
  return crop;
}

function evidenceForRegion(region: OcrRegion) {
  return { label: region.label, top: region.top * 100, left: region.left * 100, width: region.width * 100, height: region.height * 100 };
}

async function readFocusedCnpjs(worker: Awaited<ReturnType<typeof createWorker>>, image: HTMLCanvasElement, blocks: Block[] | null) {
  const readings: Record<string, { value: string; confidence: number }> = {};
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE, tessedit_char_whitelist: "0123456789./-" });
  try {
    for (const fieldId of ["prestador_cnpj", "tomador_cnpj"] as const) {
      const region: OcrRegion = fieldId === "prestador_cnpj"
        ? { left: 0.22, top: 0.12, width: 0.25, height: 0.045, label: "CNPJ do prestador" }
        : { left: 0.22, top: 0.25, width: 0.25, height: 0.045, label: "CNPJ do tomador" };
      const crop = cropImageRegion(image, region, 2)
        ?? (() => { const word = findCnpjWord(blocks, fieldId, image.width, image.height); return word && enlargeWordCrop(image, word.bbox); })();
      if (!crop) continue;
      const { data } = await worker.recognize(crop, {}, { blocks: false });
      const digits = (data.text ?? "").replace(/\D/g, "");
      if (digits.length === 14) readings[fieldId] = { value: digits, confidence: data.confidence ?? 0 };
      else {
        const word = findCnpjWord(blocks, fieldId, image.width, image.height);
        const wordCrop = word && enlargeWordCrop(image, word.bbox);
        if (!wordCrop) continue;
        const fallback = await worker.recognize(wordCrop, {}, { blocks: false });
        const fallbackDigits = (fallback.data.text ?? "").replace(/\D/g, "");
        if (fallbackDigits.length === 14) readings[fieldId] = { value: fallbackDigits, confidence: fallback.data.confidence ?? 0 };
      }
    }
  } finally {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO, tessedit_char_whitelist: "" });
  }
  return readings;
}

async function readFocusedNfseFields(worker: Awaited<ReturnType<typeof createWorker>>, image: HTMLCanvasElement) {
  const readings: Partial<Record<"numero" | "competencia" | "emissao" | "valor_operacao" | "valor_total" | "local_prestacao", ExtractedField>> = {};
  const recognizeRegion = async (region: OcrRegion, mode: PSM, whitelist = "") => {
    const crop = cropImageRegion(image, region, 2);
    if (!crop) return { text: "", confidence: 0 };
    await worker.setParameters({ tessedit_pageseg_mode: mode, tessedit_char_whitelist: whitelist });
    const { data } = await worker.recognize(crop, {}, { blocks: false });
    return { text: (data.text ?? "").trim(), confidence: data.confidence ?? 0 };
  };
  const focusedField = (value: string, confidence: number, region: OcrRegion): ExtractedField => ({ value, confidence, evidence: evidenceForRegion(region) });
  const numberRegion: OcrRegion = { left: 0, top: 0.014, width: 0.16, height: 0.018, label: "Número da NFS-e" };
  const competenceRegion: OcrRegion = { left: 0.23, top: 0.014, width: 0.27, height: 0.018, label: "Competência" };
  const issueRegion: OcrRegion = { left: 0.47, top: 0.014, width: 0.42, height: 0.018, label: "Data e hora da emissão" };
  const locationRegion: OcrRegion = { left: 0.66, top: 0.34, width: 0.33, height: 0.12, label: "Local da prestação" };
  const amountRegion: OcrRegion = { left: 0.20, top: 0.92, width: 0.56, height: 0.08, label: "Valores da operação e valor líquido" };
  try {
    const numberRead = await recognizeRegion(numberRegion, PSM.SINGLE_LINE, "0123456789");
    const number = numberRead.text.match(/\b\d{1,12}\b/)?.[0];
    if (number) readings.numero = focusedField(number, numberRead.confidence, numberRegion);

    const competenceRead = await recognizeRegion(competenceRegion, PSM.SINGLE_LINE, "0123456789/.-");
    const competence = competenceRead.text.match(/\b\d{2}[/.\-]\d{2}[/.\-]\d{4}\b/)?.[0];
    if (competence) readings.competencia = focusedField(competence, competenceRead.confidence, competenceRegion);

    const issueRead = await recognizeRegion(issueRegion, PSM.SINGLE_LINE, "0123456789/.:-");
    const issue = issueRead.text.match(/\b\d{2}[/.\-]\d{2}[/.\-]\d{4}\s+\d{2}:\d{2}:\d{2}\b/)?.[0];
    if (issue) readings.emissao = focusedField(issue, issueRead.confidence, issueRegion);

    const locationRead = await recognizeRegion(locationRegion, PSM.SINGLE_BLOCK);
    const locationLine = locationRead.text.split(/\r?\n/).map((line) => line.trim()).find((line) => /\b[A-ZÀ-Ú][A-ZÀ-Ú .'-]{2,}\s*[-/]\s*[A-Z]{2}\b/i.test(line) && !/LOCAL|SIGLA|PAIS/i.test(line));
    if (locationLine) readings.local_prestacao = focusedField(locationLine.replace(/\s{2,}/g, " "), locationRead.confidence, locationRegion);

    const amountRead = await recognizeRegion(amountRegion, PSM.SINGLE_BLOCK);
    const amountMatches = [...amountRead.text.matchAll(/(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/gi)];
    const operationLine = amountRead.text.split(/\r?\n/).findIndex((line) => /OPERACAO|SERVICO/i.test(line.normalize("NFD").replace(/[\u0300-\u036f]/g, "")));
    const operationAmount = operationLine >= 0
      ? amountRead.text.split(/\r?\n/).slice(operationLine, operationLine + 2).join(" ").match(/(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/i)?.[1]
      : undefined;
    const amount = operationAmount ?? amountMatches[0]?.[1];
    if (amount) {
      const formatted = `R$ ${amount}`;
      readings.valor_operacao = focusedField(formatted, amountRead.confidence, amountRegion);
    }
    const amountLines = amountRead.text.split(/\r?\n/);
    const liquidLine = amountLines.findIndex((line) => /LIQUIDO.*NFS|NFS.*LIQUIDO/i.test(line.normalize("NFD").replace(/[\u0300-\u036f]/g, "")));
    const liquidAmount = liquidLine >= 0
      ? amountLines.slice(liquidLine, liquidLine + 2).join(" ").match(/(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/i)?.[1]
      : amountMatches.map((match) => match[1]).find((candidate) => candidate !== amount);
    if (liquidAmount) readings.valor_total = focusedField(`R$ ${liquidAmount}`, amountRead.confidence, amountRegion);
  } finally {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO, tessedit_char_whitelist: "" });
  }
  return readings;
}

const initialGroups: Group[] = [
  {
    id: "identificacao",
    title: "Identificação da nota",
    icon: FileText,
    fields: [
      { id: "numero", label: "Número da NFS-e", value: "4", status: "claro", evidence: { label: "Número da nota", top: 5, left: 1.2, width: 15.2, height: 9.5 } },
      { id: "competencia", label: "Competência", value: "03/12/2026", status: "revisar", evidence: { label: "Competência", top: 5, left: 25.8, width: 18, height: 8 } },
      { id: "emissao", label: "Data e hora da emissão", value: "03/12/2026 12:16:46", status: "revisar", evidence: { label: "Data de emissão", top: 5, left: 62.5, width: 27, height: 8 } },
      { id: "vencimento", label: "Vencimento", value: "", status: "nao-localizado" },
    ],
  },
  {
    id: "prestador",
    title: "Prestador / fornecedor",
    icon: BadgeCheck,
    fields: [
      { id: "prestador_nome", label: "Razão social", value: "ACS INSTALAÇÕES DE KITE PORTA PRONTA LTDA", status: "revisar", evidence: { label: "Prestador", top: 16.5, left: 1.2, width: 39.5, height: 17.5 } },
      { id: "prestador_cnpj", label: "CNPJ", value: "62.305.937/0001-13", status: "claro", evidence: { label: "CNPJ do prestador", top: 16.5, left: 25.7, width: 15, height: 8 } },
      { id: "simples", label: "Simples Nacional", value: "Optante — Microempresa ou Empresa de Pequeno Porte", status: "revisar", evidence: { label: "Indicação do Simples", top: 34.2, left: 1.2, width: 41, height: 7.8 } },
    ],
  },
  {
    id: "tomador",
    title: "Tomador / adquirente",
    icon: FileText,
    fields: [
      { id: "tomador_nome", label: "Razão social", value: "PLANO CAPITAL EMPREENDIMENTOS IMOBILIÁRIOS LTDA", status: "revisar", evidence: { label: "Tomador", top: 42, left: 1.2, width: 41, height: 17 } },
      { id: "tomador_cnpj", label: "CNPJ", value: "52.903.906/0001-01", status: "revisar", evidence: { label: "CNPJ do tomador", top: 42, left: 1.2, width: 40, height: 8 } },
      { id: "tomador_endereco", label: "Endereço", value: "GERIVATIBA, 207, CJ 172, BUTANTÃ", status: "revisar", evidence: { label: "Endereço do tomador", top: 50, left: 1.2, width: 40, height: 8 } },
    ],
  },
  {
    id: "servico",
    title: "Serviço prestado",
    icon: ScanLine,
    fields: [
      { id: "codigo", label: "Código de tributação nacional", value: "07.02.02", status: "revisar", evidence: { label: "Código do serviço", top: 60, left: 25.8, width: 22, height: 7 } },
      { id: "local_prestacao", label: "Local da prestação", value: "", status: "nao-localizado" },
      { id: "descricao", label: "Descrição do serviço", value: "Execução, por empreitada ou subempreitada, de obras de construção civil, hidráulica ou elétrica e outras semelhantes. Revisão de pavimentos e instalação de portas internas e externas.", status: "revisar", multiline: true, evidence: { label: "Descrição do serviço", top: 59, left: 1.2, width: 97, height: 17 } },
    ],
  },
  {
    id: "obra",
    title: "Dados da obra",
    icon: FileText,
    fields: [
      { id: "cno", label: "Número do CNO", value: "", status: "nao-localizado" },
      { id: "inscricao_obra", label: "Inscrição da obra", value: "", status: "nao-localizado" },
      { id: "endereco_obra", label: "Endereço da obra", value: "", status: "nao-localizado", multiline: true },
    ],
  },
  {
    id: "valores",
    title: "Valores e tributos destacados",
    icon: FileText,
    fields: [
      { id: "valor_operacao", label: "Valor da operação / serviço", value: "R$ 5.840,00", status: "claro", evidence: { label: "Valor da operação", top: 79.5, left: 25.8, width: 23, height: 8 } },
      { id: "valor_total", label: "Valor líquido da NFS-e", value: "R$ 5.840,00", status: "claro", evidence: { label: "Valor líquido da NFS-e", top: 79.5, left: 1.2, width: 23, height: 8 } },
      { id: "retencoes", label: "Retenções destacadas", value: "Não identificadas com segurança no print", status: "nao-localizado", evidence: { label: "Informações tributárias", top: 66, left: 1.2, width: 97, height: 12 } },
      { id: "info_tributos", label: "Informações complementares de tributos", value: "Totais aproximados dos tributos conforme Lei nº 12.741/2012", status: "revisar", multiline: true, evidence: { label: "Informações complementares", top: 93.5, left: 1.2, width: 97, height: 6 } },
    ],
  },
];
const totalFieldCount = initialGroups.flatMap((group) => group.fields).length;

const statusText = {
  claro: "Leitura clara",
  revisar: "Confira no print",
  "nao-localizado": "Não localizado",
  "nao-aplicavel": "Não exigido",
} as const;

function municipalityName(location: string) {
  return location.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().split(/\s*[-/]\s*/)[0].replace(/[^A-Z0-9]+/g, " ").trim();
}

export default function Home() {
  const auth = useAuth();
  const [groups, setGroups] = useState(initialGroups);
  const [activeEvidence, setActiveEvidence] = useState<Field["evidence"] | null>(null);
  const [zoom, setZoom] = useState(1);
  const [documentSrc, setDocumentSrc] = useState(EXAMPLE_IMAGE);
  const [pageSources, setPageSources] = useState<string[]>([EXAMPLE_IMAGE]);
  const [viewerPage, setViewerPage] = useState(0);
  const [fileName, setFileName] = useState("nfse-exemplo.png");
  const [pasteMessage, setPasteMessage] = useState("Clique aqui e pressione Ctrl+V para colar uma imagem.");
  const [customFile, setCustomFile] = useState(false);
  const [showTaxes, setShowTaxes] = useState(true);
  const [reviewNotice, setReviewNotice] = useState(false);
  const [ocrState, setOcrState] = useState<"loading" | "done" | "error">("loading");
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrMessage, setOcrMessage] = useState("Preparando OCR em português…");
  const [ocrText, setOcrText] = useState("");
  const [editedFields, setEditedFields] = useState<string[]>([]);
  const workerRef = useRef<Awaited<ReturnType<typeof createWorker>> | null>(null);
  const requestRef = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const objectUrls = useRef<string[]>([]);

  useEffect(() => () => {
    requestRef.current += 1;
    objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    if (workerRef.current) void workerRef.current.terminate();
  }, []);

  const updateField = (fieldId: string, value: string) => {
    setEditedFields((current) => current.includes(fieldId) ? current : [...current, fieldId]);
    setGroups((current) => current.map((group) => ({
      ...group,
      fields: group.fields.map((field) => field.id === fieldId ? { ...field, value } : field),
    })));
    setReviewNotice(false);
  };

  const runOcr = async (sources: string | string[]) => {
    const pageUrls = Array.isArray(sources) ? sources : [sources];
    const requestId = ++requestRef.current;
    setOcrState("loading");
    setOcrProgress(0);
    setOcrMessage("Carregando mecanismo OCR local…");
    setOcrText("");
    setEditedFields([]);
    setActiveEvidence(null);
    setReviewNotice(false);
    setGroups((current) => current.map((group) => ({ ...group, fields: group.fields.map((field) => ({ ...field, value: "", status: "nao-localizado" as const, evidence: undefined })) })));
    try {
      if (workerRef.current) {
        await workerRef.current.terminate();
        workerRef.current = null;
      }
      let ocrPageIndex = 0;
      const worker = await createWorker("por", 1, {
        workerPath: `${ASSET_BASE}ocr/worker.min.js`,
        corePath: `${ASSET_BASE}ocr/core`,
        langPath: `${ASSET_BASE}ocr/lang`,
        gzip: true,
        cachePath: "auditai-ocr-por-v1",
        logger: (message) => {
          if (requestId !== requestRef.current) return;
          setOcrProgress(Math.round(((ocrPageIndex + (message.progress ?? 0)) / pageUrls.length) * 100));
          setOcrMessage(pageUrls.length > 1 ? `Lendo página ${Math.min(ocrPageIndex + 1, pageUrls.length)} de ${pageUrls.length}…` : message.status === "recognizing text" ? "Lendo texto do print…" : "Preparando reconhecimento em português…");
        },
      });
      workerRef.current = worker;
      let extracted: ReturnType<typeof parseNfseOcr> = {};
      const pageTexts: string[] = [];
      for (let pageIndex = 0; pageIndex < pageUrls.length; pageIndex++) {
        ocrPageIndex = pageIndex;
        const image = new Image();
        image.src = pageUrls[pageIndex];
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error("Não foi possível abrir uma página do arquivo."));
        });
        if (requestId !== requestRef.current) return;
        const preparedImage = prepareImageForOcr(image);
        const { data } = await worker.recognize(preparedImage, { rotateAuto: true }, { blocks: true });
        if (requestId !== requestRef.current) return;
        pageTexts.push(data.text ?? "");
        setOcrText(pageTexts.join("\n\n"));
        setOcrMessage(pageUrls.length > 1 ? `Refinando os campos da página ${pageIndex + 1} de ${pageUrls.length}…` : "Refinando número, datas, CNPJs, local e valores em recortes ampliados…");
        const focusedCnpjs = await readFocusedCnpjs(worker, preparedImage, data.blocks);
        if (requestId !== requestRef.current) return;
        const focusedReads = await readFocusedNfseFields(worker, preparedImage);
        if (requestId !== requestRef.current) return;
        const pageExtracted = parseNfseOcr(data.text ?? "", data.blocks, preparedImage.width, preparedImage.height, focusedCnpjs, focusedReads);
        for (const [fieldId, field] of Object.entries(pageExtracted)) {
          if (!field?.value || extracted[fieldId]?.value) continue;
          extracted[fieldId] = field.evidence ? { ...field, evidence: { ...field.evidence, pageIndex } } : field;
        }
      }
      if (requestId !== requestRef.current) return;
      const allPageText = pageTexts.join("\n\n");
      extracted.rawText = { value: allPageText.trim(), confidence: 100 };
      const extractedCount = Object.entries(extracted).filter(([key, field]) => key !== "rawText" && Boolean(field?.value)).length;
      const alwaysReview = new Set(["numero", "competencia", "emissao", "vencimento", "prestador_nome", "prestador_cnpj", "simples", "tomador_nome", "tomador_cnpj", "tomador_endereco", "codigo", "local_prestacao", "descricao", "cno", "inscricao_obra", "endereco_obra", "valor_operacao", "valor_total", "retencoes", "info_tributos"]);
      const serviceMunicipality = municipalityName(extracted.local_prestacao?.value ?? "");
      const fieldsNotRequiredForMunicipality = Boolean(serviceMunicipality && serviceMunicipality !== "SAO PAULO");
      const worksiteFieldIds = new Set(["cno", "inscricao_obra", "endereco_obra"]);
      setGroups((current) => current.map((group) => ({
        ...group,
        fields: group.fields.map((field) => {
          const match = extracted[field.id];
          if (!match?.value) {
            const notApplicable = fieldsNotRequiredForMunicipality && worksiteFieldIds.has(field.id);
            return { ...field, value: "", status: notApplicable ? "nao-aplicavel" as const : "nao-localizado" as const, evidence: undefined };
          }
          return { ...field, value: match.value, status: match.confidence >= 78 && !alwaysReview.has(field.id) ? "claro" as const : "revisar" as const, evidence: match.evidence ?? field.evidence };
        }),
      })));
      setOcrState("done");
      setOcrProgress(100);
      setOcrMessage(`${pageUrls.length > 1 ? `PDF lido página a página (${pageUrls.length} páginas)` : "Leitura concluída neste navegador"} — ${extractedCount} de ${totalFieldCount} campos localizados. Confira o que foi lido e preencha manualmente o que não aparecer.`);
      await worker.terminate();
      workerRef.current = null;
    } catch (error) {
      if (requestId !== requestRef.current) return;
      console.error("Local OCR failed", error);
      setOcrState("error");
      setOcrMessage("Não foi possível concluir o OCR. Tente um print mais nítido ou ajuste os campos manualmente.");
    }
  };

  useEffect(() => {
    void runOcr(EXAMPLE_IMAGE);
  }, []);

  const handleFile = async (file?: File, pasted = false) => {
    if (!file) return;
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!file.type.startsWith("image/") && !isPdf) {
      window.alert("Envie um arquivo PDF ou uma imagem PNG, JPG ou WEBP.");
      return;
    }
    requestRef.current += 1;
    if (workerRef.current) {
      await workerRef.current.terminate();
      workerRef.current = null;
    }
    setOcrState("loading");
    setOcrProgress(0);
    setOcrMessage(isPdf ? "Preparando páginas do PDF neste navegador…" : "Preparando imagem neste navegador…");
    setPasteMessage(pasted ? "Imagem colada; iniciando a leitura local no navegador." : "Arquivo carregado localmente no navegador.");
    objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrls.current = [];
    try {
      const urls = isPdf ? await renderPdfPages(file) : [URL.createObjectURL(file)];
      objectUrls.current = urls;
      setPageSources(urls);
      setViewerPage(0);
      setDocumentSrc(urls[0]);
      setFileName(file.name || (isPdf ? "documento.pdf" : "print-colado.png"));
      setPasteMessage(isPdf ? `PDF carregado localmente; OCR de ${urls.length} ${urls.length === 1 ? "página" : "páginas"} neste navegador.` : pasted ? "Print colado; iniciando a leitura local no navegador." : "Imagem carregada localmente. Você também pode colar outra com Ctrl+V.");
      setCustomFile(true);
      setActiveEvidence(null);
      setZoom(1);
      void runOcr(urls);
    } catch (error) {
      console.error("Local file preparation failed", error);
      window.alert(error instanceof Error ? error.message : "Não foi possível abrir o arquivo selecionado.");
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLDivElement>) => {
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, [contenteditable='true']"))) return;
    const imageItem = Array.from(event.clipboardData.items).find((item) => item.kind === "file" && item.type.startsWith("image/"));
    const imageFile = imageItem?.getAsFile() ?? Array.from(event.clipboardData.files).find((file) => file.type.startsWith("image/"));
    if (!imageFile) return;
    event.preventDefault();
    handleFile(imageFile, true);
  };

  const resetDemo = () => {
    objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrls.current = [];
    setDocumentSrc(EXAMPLE_IMAGE);
    setPageSources([EXAMPLE_IMAGE]);
    setViewerPage(0);
    setFileName("nfse-exemplo.png");
    setCustomFile(false);
    setPasteMessage("Clique aqui e pressione Ctrl+V para colar uma imagem.");
    setGroups(initialGroups);
    setActiveEvidence(null);
    setZoom(1);
    setReviewNotice(false);
    void runOcr(EXAMPLE_IMAGE);
  };

  const markReviewed = () => setReviewNotice(true);
  const changedCount = editedFields.length;
  const simplesDeclaration = groups.flatMap((group) => group.fields).find((field) => field.id === "simples")?.value ?? "";
  const isSimplesOptante = /optante/i.test(simplesDeclaration) && !/não\s*optante/i.test(simplesDeclaration);
  const isSimplesNotOptante = /não\s*optante|nao\s*optante/i.test(simplesDeclaration);
  const fieldValue = (id: string) => groups.flatMap((group) => group.fields).find((field) => field.id === id)?.value ?? "";
  const inssRetention = hasInssRetention(fieldValue("retencoes"));
  const isConstructionService = /07[.\s]?02/.test(fieldValue("codigo")) || /constru|obra|empreitad/i.test(fieldValue("descricao"));
  const serviceLocation = fieldValue("local_prestacao");
  const serviceMunicipality = municipalityName(serviceLocation);
  const isSaoPauloMunicipality = serviceMunicipality === "SAO PAULO";
  const worksiteNotRequired = Boolean(serviceLocation) && !isSaoPauloMunicipality;
  const missingWorkFields = isSaoPauloMunicipality ? ["cno", "inscricao_obra", "endereco_obra"].filter((id) => !fieldValue(id)) : [];
  const userLabel = auth.user?.nome || auth.user?.username || auth.user?.name || auth.user?.email || "Controladoria";
  const avatarInitials = userLabel.split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
  const returnToVilaEma = () => window.location.replace("/controle-materiais/");

  return (
    <div className="app-shell" onPaste={handlePaste}>
      <header className="topbar">
        <div className="brand-lockup brand-lockup-controladoria">
          <img className="brand-logo" src={`${ASSET_BASE}assets/planoeplano-logo.png`} alt="Plano & Plano" />
          <span className="brand-separator" aria-hidden="true" />
          <div className="brand-copy"><strong>CONTROLADORIA</strong><span>CONFERÊNCIA ASSISTIDA</span></div>
        </div>
        <div className="topbar-right">
          <span className="workspace-label"><span className="workspace-dot" />Área de trabalho</span>
          <span className="workspace-label account-label" title={userLabel}>{userLabel}</span>
          <button className="button button-quiet topbar-logout" type="button" onClick={returnToVilaEma} aria-label="Voltar à Vila Ema"><LogOut size={14} />Voltar à Vila Ema</button>
          <div className="avatar" aria-hidden="true">{avatarInitials || "AA"}</div>
        </div>
      </header>

      <main className="page-wrap">
        <div className="breadcrumb"><span>Início</span><ArrowRight size={13} /><strong>Conferência de NFS-e</strong></div>

        <section className="page-heading">
          <div>
            <div className="eyebrow"><span className="eyebrow-line" />ESPAÇO DE REVISÃO</div>
            <h1>Conferência de nota fiscal</h1>
            <p className="heading-subtitle">Compare o print com os dados identificados e revise cada campo com tranquilidade.</p>
          </div>
          <button className="button button-quiet" onClick={resetDemo}><RotateCcw size={15} /> Restaurar demonstração</button>
        </section>

        <div className="workspace">
          <section className="document-panel panel" aria-label="Visualização do documento">
            <div className="panel-header document-panel-header">
              <div className="panel-title-wrap"><div className="section-icon document-icon"><FileImage size={16} /></div><div><h2>Documento da nota</h2><p>Print ou PDF · processamento local neste navegador</p></div></div>
              <button className="icon-button" title="Substituir print" aria-label="Substituir print" onClick={() => fileInput.current?.click()}><ArrowDownToLine size={16} /></button>
            </div>
            <div className="document-file-row"><div className="file-chip"><FileImage size={14} /><span title={fileName}>{fileName}</span></div><span className="page-count">{pageSources.length} {pageSources.length === 1 ? "página" : "páginas"}</span></div>
            <button className="paste-target" type="button" onClick={(event) => event.currentTarget.focus()} aria-label="Área para colar o print da nota">
              <ClipboardPaste size={16} />
              <span className="paste-target-copy"><strong>Colar print da área de transferência</strong><small>{pasteMessage}</small></span>
              <kbd>Ctrl+V</kbd>
            </button>
            <div className="viewer-wrap">
              <div className="viewer-canvas">
                <div className="image-stage" style={{ transform: `scale(${zoom})` }}>
                  <img className="invoice-image" src={documentSrc} alt="Print de demonstração de uma NFS-e com campos marcados em vermelho" />
                  {activeEvidence && <div className="evidence-highlight" style={{ top: `${activeEvidence.top}%`, left: `${activeEvidence.left}%`, width: `${activeEvidence.width}%`, height: `${activeEvidence.height}%` }}><span>{activeEvidence.label}</span></div>}
                </div>
                {ocrState === "loading" && <div className="custom-image-disclaimer"><Info size={14} /> Processando a imagem neste navegador…</div>}
              </div>
            </div>
            <div className="viewer-footer">
              <span className="viewer-hint"><Focus size={14} /> Selecione “Ver evidência” para localizar um campo</span>
              <div className="zoom-controls">
                {pageSources.length > 1 && <><button className="zoom-button" onClick={() => { const next = Math.max(0, viewerPage - 1); setViewerPage(next); setDocumentSrc(pageSources[next]); setActiveEvidence(null); }} aria-label="Página anterior" disabled={viewerPage === 0}><ChevronUp size={14} /></button><span>Página {viewerPage + 1}/{pageSources.length}</span><button className="zoom-button" onClick={() => { const next = Math.min(pageSources.length - 1, viewerPage + 1); setViewerPage(next); setDocumentSrc(pageSources[next]); setActiveEvidence(null); }} aria-label="Próxima página" disabled={viewerPage === pageSources.length - 1}><ChevronDown size={14} /></button></>}
                <button className="zoom-button" onClick={() => setZoom((v) => Math.max(0.65, +(v - 0.15).toFixed(2)))} aria-label="Diminuir zoom"><Minus size={14} /></button>
                <span>{Math.round(zoom * 100)}%</span>
                <button className="zoom-button" onClick={() => setZoom((v) => Math.min(1.9, +(v + 0.15).toFixed(2)))} aria-label="Aumentar zoom"><Plus size={14} /></button>
                <button className="fit-button" onClick={() => setZoom(1)}>Ajustar</button>
              </div>
            </div>
            <input ref={fileInput} type="file" accept="application/pdf,image/png,image/jpeg,image/webp,.pdf" hidden onChange={(event) => { void handleFile(event.target.files?.[0]); event.target.value = ""; }} />
            <button className="replace-document" onClick={() => fileInput.current?.click()}><CloudUpload size={15} /> Escolher outro print ou PDF</button>
          </section>

          <section className="data-panel panel" aria-label="Dados para conferência">
            <div className="data-panel-heading">
              <div><div className="eyebrow small-eyebrow">DADOS PARA CONFERÊNCIA</div><h2>Informações da nota</h2></div>
              <span className="field-count"><span className="status-dot status-ok" />{groups.flatMap((g) => g.fields).length} campos</span>
            </div>
            <div className={`ocr-status ${ocrState}`}><span className="ocr-status-icon">{ocrState === "done" ? <Check size={14} /> : ocrState === "error" ? <AlertCircle size={14} /> : <ScanLine size={14} />}</span><span><strong>{ocrMessage}</strong><small>{ocrState === "loading" ? `${ocrProgress}% · o primeiro carregamento do idioma pode demorar um pouco` : ocrState === "done" ? "OCR executado localmente · os campos extraídos continuam editáveis" : "Os campos continuam disponíveis para preenchimento manual"}</small></span>{ocrState === "loading" && <span className="ocr-progress"><i style={{ width: `${ocrProgress}%` }} /></span>}</div>
            <div className="edit-tip"><Pencil size={13} /><span>Revise os campos: OCR pode errar em texto pequeno. Ajustes manuais ficam sinalizados.</span></div>

            <div className="group-list">
              {groups.map((group) => {
                const Icon = group.icon;
                const isTaxGroup = group.id === "valores";
                return (
                  <section className={`field-group ${isTaxGroup ? "last-group" : ""}`} key={group.id}>
                    <button className="group-heading" onClick={() => isTaxGroup && setShowTaxes((v) => !v)} aria-expanded={isTaxGroup ? showTaxes : true}>
                      <span className="group-icon"><Icon size={15} /></span><span>{group.title}</span>
                      <span className="group-rule" />
                      {isTaxGroup && (showTaxes ? <ChevronUp size={15} /> : <ChevronDown size={15} />)}
                    </button>
                    {(!isTaxGroup || showTaxes) && <div className="field-grid">
                      {group.fields.map((field) => {
                        return <div className={`field-card ${field.multiline ? "field-card-wide" : ""}`} key={field.id}>
                          <div className="field-label-row"><label htmlFor={field.id}>{field.label}</label><span className={`read-status ${field.status}`}>{field.status === "claro" ? <Check size={11} /> : field.status === "nao-localizado" ? <AlertCircle size={11} /> : <CircleHelp size={11} />}{statusText[field.status]}</span></div>
                          {field.multiline ? <textarea id={field.id} value={field.value} rows={field.id === "descricao" ? 3 : 2} onChange={(event) => updateField(field.id, event.target.value)} /> : <input id={field.id} value={field.value} placeholder={field.status === "nao-aplicavel" ? "Não exigido para esta localidade" : undefined} onChange={(event) => updateField(field.id, event.target.value)} />}
                          {field.id === "vencimento" && !field.value && ocrState === "done" && <small style={{ display: "block", marginTop: 5, color: "#7a5b18", lineHeight: 1.4 }}>Não localizado pelo OCR. Confira o print; se não houver vencimento indicado, digite “Não consta”.</small>}
                          <div className="field-meta">
                            {editedFields.includes(field.id) ? <span className="edited-label"><Pencil size={11} /> Editado manualmente</span> : <span className="source-label"><ScanLine size={11} /> {field.status === "nao-aplicavel" ? "Dispensado para o município" : field.value ? "Lido pelo OCR" : "Não localizado"}</span>}
                            {field.evidence && <button className={`evidence-link ${activeEvidence?.label === field.evidence.label ? "is-active" : ""}`} onClick={() => {const page = field.evidence?.pageIndex ?? 0; setViewerPage(page); setDocumentSrc(pageSources[page] ?? pageSources[0]); setActiveEvidence(field.evidence ?? null); document.querySelector(".document-panel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });}}><Focus size={11} /> Ver evidência</button>}
                          </div>
                        </div>;
                      })}
                    </div>}
                  </section>
                );
              })}
            </div>

            <details className="ocr-raw-text"><summary>Texto reconhecido pelo OCR local</summary><pre>{ocrText || (ocrState === "loading" ? "Aguardando leitura…" : "Nenhum texto reconhecido.")}</pre></details>

            <section className="declaration-guidance" aria-label="Verificação de cartas e declarações">
              <div className="declaration-heading"><BadgeCheck size={15} /><strong>Cartas e declarações</strong><span>Verificação de apoio</span></div>
              <div className="declaration-row">
                <span className="declaration-label">Carta do Simples Nacional</span>
                <strong className={isSimplesOptante ? "declaration-check" : "declaration-na"}>{isSimplesOptante ? "Optante identificado — conferir e solicitar a carta do Simples" : isSimplesNotOptante ? "Não aplicável: prestador indicado como não optante" : "Enquadramento não identificado — confira o print"}</strong>
                <small>{isSimplesOptante ? "Verifique a carta e a documentação conforme o caso e o procedimento interno." : isSimplesNotOptante ? "Indicação baseada no campo lido; confirme no documento." : "O OCR não encontrou uma indicação segura de optante ou não optante."}</small>
              </div>
              <div className="declaration-row">
                <span className="declaration-label">Desoneração da folha (CPRB)</span>
                <strong className={inssRetention ? "declaration-check" : "declaration-na"}>{inssRetention ? "Retenção de INSS identificada — carta de desoneração necessária" : "Sem retenção de INSS identificada — carta não necessária, se confirmado no print"}</strong>
                <small>{inssRetention ? "Aplicar a orientação do Departamento Tributário quando houver retenção do INSS, independentemente do percentual. Não confundir com ISS." : "O OCR não localizou retenção positiva de INSS. Confira a seção de retenções no print; se não houver retenção, a carta não será necessária. Retenção de ISS não aciona esta regra."}</small>
              </div>
            </section>

            {isConstructionService && worksiteNotRequired && <div className="findings-card worksite-not-required" role="status">
              <div className="findings-icon"><Info size={16} /></div>
              <div><strong>Campos de obra não exigidos para este município</strong><p>Local da prestação identificado como {serviceLocation}. Nesta conferência, CNO, inscrição e endereço da obra só são apontados como pendência quando o município da prestação é São Paulo.</p></div>
              <span className="attention-pill">Regra local</span>
            </div>}

            {isConstructionService && !serviceLocation && <div className="findings-card worksite-finding" role="status">
              <div className="findings-icon"><Info size={16} /></div>
              <div><strong>Confirme o município da prestação</strong><p>O local não foi identificado pelo OCR. Confira no print antes de avaliar CNO, inscrição ou endereço da obra; esta conferência só aponta esses campos como pendência para o Município de São Paulo.</p></div>
              <span className="attention-pill">Confira no print</span>
            </div>}

            {isConstructionService && missingWorkFields.length > 0 && <div className="findings-card worksite-finding">
              <div className="findings-icon"><AlertCircle size={16} /></div>
              <div><strong>Dados da obra não localizados — conferir pendência documental</strong><p>O serviço foi identificado como relacionado a obra. O OCR não localizou {missingWorkFields.map((id) => id === "cno" ? "número do CNO" : id === "inscricao_obra" ? "inscrição da obra" : "endereço da obra").join(", ")}. Confira a nota e, se a ausência se confirmar, siga a orientação do Departamento Tributário.</p></div>
              <span className="attention-pill">Conferência humana</span>
            </div>}

            <div className="findings-card">
              <div className="findings-icon"><Info size={16} /></div>
              <div><strong>Ponto para conferir</strong><p>Este protótipo não determina se há retenções aplicáveis. Verifique os tributos diretamente no documento e siga seu processo habitual.</p></div>
              <span className="attention-pill">Revisão humana</span>
            </div>

            <div className="review-footer">
              <div className="review-summary"><span className="review-summary-mark"><Check size={13} /></span><span>{reviewNotice ? "Revisão visual marcada nesta tela" : "Revise os campos antes de seguir"}<small>{changedCount > 0 ? `${changedCount} ${changedCount === 1 ? "campo ajustado" : "campos ajustados"} manualmente` : "Nada é aprovado ou enviado por aqui"}</small></span></div>
              <button className="button button-primary" onClick={markReviewed}>{reviewNotice ? <><Check size={15} /> Revisado</> : <>Marcar como revisado <ArrowRight size={15} /></>}</button>
            </div>
          </section>
        </div>
        <footer className="page-footer"><span><ShieldAlert size={13} /> Ferramenta de apoio. A conferência e as decisões continuam sob responsabilidade do usuário.</span></footer>
      </main>
    </div>
  );
}
