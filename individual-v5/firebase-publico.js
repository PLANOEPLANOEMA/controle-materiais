import '../firebase-controle-usuarios.js';
import {getApp} from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-app.js';
const app=getApp();
if(app.options.projectId!=='planoeplano')throw Error('Projeto divergente.');
export default app.options;
