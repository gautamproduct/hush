import ort from 'onnxruntime-node';import {Tokenizer} from '@huggingface/tokenizers';import fs from 'fs';import {engine,INDIC} from '../src/indic.js';
const D='.claude/models/en-indic/',J=f=>JSON.parse(fs.readFileSync(D+f)),S=f=>ort.InferenceSession.create(D+f,{intraOpNumThreads:4});
const[enc,dec,past]=await Promise.all(['encoder_model.onnx','decoder_model.onnx','decoder_with_past_model.onnx'].map(S)),e=engine(ort,{enc,dec,past,src:new Tokenizer(J('tokenizer_src.json'),{}),tgt:new Tokenizer(J('tokenizer_tgt.json'),{}),meta:J('tokenizer_meta.json')});
export const EN=['Notice of rent revision','Date: 14/11/2026','Dear tenant,','Your lease for the second floor ends on 31/12/2026.','If you wish to stay, the new monthly rent will be ₹18,500 from January.','Please reply in writing before 15/12/2026.','Item','Amount','Monthly rent','Maintenance','Total','Yours sincerely,','Building manager'];
const o={en:EN};for(const l of ['hi','ta','bn','mr']){o[l]=[];for(const t of EN)o[l].push(await e(t,'eng_Latn',INDIC[l]))}
fs.writeFileSync('src/sample.json',JSON.stringify(o,null,1));console.log(JSON.stringify(o,null,1));process.exit(0);
