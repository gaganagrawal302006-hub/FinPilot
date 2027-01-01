import type { MascotAction } from "./mascot-behavior";
interface PipMascotProps { variant?: "hero" | "avatar"; action?: MascotAction; motionKey?: number; }
export function PipMascot({variant="hero",action="idle",motionKey=0}:PipMascotProps){
 const compact=variant==="avatar";
 return <div key={motionKey} className={compact?"fp-pip-mascot-stage fp-pip-mascot-stage--avatar":"fp-pip-mascot-stage fp-pip-mascot-stage--hero"} data-action={action}>
  <svg viewBox={compact?"38 16 294 286":"0 0 360 390"} role="img" aria-label="Pip, FinPilot's friendly pig money guide" className="fp-pip-mascot-svg" xmlns="http://www.w3.org/2000/svg">
   <defs>
    <linearGradient id="pip-skin" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#FFD1C1"/><stop offset="1" stopColor="#E98E85"/></linearGradient>
    <linearGradient id="pip-jacket" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#243D69"/><stop offset="1" stopColor="#101D3A"/></linearGradient>
    <linearGradient id="pip-coin" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#FFE19A"/><stop offset="1" stopColor="#C98524"/></linearGradient>
   </defs>
   <g className="fp-pip-mascot-art">
    <ellipse cx="176" cy="367" rx="111" ry="13" fill="#071326" opacity=".12"/>
    <path d="M83 98 62 34Q58 15 81 24L137 58M225 57 281 24Q303 16 298 39L278 111" fill="url(#pip-skin)" stroke="#C97873" strokeWidth="5" strokeLinejoin="round"/><path d="M83 72 100 91 119 74M246 74 267 91 283 70" fill="#F5A69C"/>
    <path d="M93 100Q100 56 174 54Q253 54 266 111L276 176Q275 245 179 252Q81 246 79 176Z" fill="url(#pip-skin)" stroke="#C97873" strokeWidth="4"/>
    <g className="fp-pip-eyes"><path d="M121 120Q140 104 157 117M200 117Q220 104 238 120" fill="none" stroke="#5A342F" strokeWidth="8" strokeLinecap="round"/><ellipse cx="143" cy="144" rx="25" ry="29" fill="white"/><ellipse cx="217" cy="144" rx="25" ry="29" fill="white"/><circle cx="149" cy="147" r="12" fill="#30272B"/><circle cx="211" cy="147" r="12" fill="#30272B"/><circle cx="153" cy="142" r="4" fill="white"/><circle cx="215" cy="142" r="4" fill="white"/></g>
    <path d="M112 138Q139 104 165 136M194 136Q220 104 247 138" fill="none" stroke="#B47A31" strokeWidth="5"/><path d="M166 160Q180 151 194 160L205 184Q203 207 180 211Q157 207 155 184Z" fill="#F28E8A" stroke="#C97873" strokeWidth="3"/><ellipse cx="169" cy="184" rx="4" ry="7" fill="#8C4A4A"/><ellipse cx="191" cy="184" rx="4" ry="7" fill="#8C4A4A"/><path d="M155 220Q180 240 205 220" fill="none" stroke="#8F4A48" strokeWidth="5" strokeLinecap="round"/>
    <path d="M95 246Q134 222 177 240Q225 221 266 247L304 355Q249 380 180 370Q108 379 49 354Z" fill="url(#pip-jacket)" stroke="#0D1830" strokeWidth="5"/><path d="M146 238 180 279 214 238 232 355 127 355Z" fill="#25AFA4"/><path d="M145 238 180 279 160 306 119 252M214 238 180 279 200 306 241 252" fill="none" stroke="#D6A85E" strokeWidth="4"/><path d="M179 279 179 349" stroke="#D8B56D" strokeWidth="3" strokeDasharray="4 10"/><circle cx="180" cy="309" r="5" fill="#EBC477"/><circle cx="180" cy="337" r="5" fill="#EBC477"/>
    <g className="fp-pip-left-arm"><path d="M53 278Q18 258 14 228Q12 211 28 210Q41 209 49 232L91 267" fill="url(#pip-skin)" stroke="#C97873" strokeWidth="4"/></g><g className="fp-pip-right-arm"><path d="M273 272Q303 251 311 226Q317 207 333 215Q346 223 333 246L306 294" fill="url(#pip-skin)" stroke="#C97873" strokeWidth="4"/></g>
    <g className="fp-pip-gold-coin"><circle cx="299" cy="222" r="43" fill="url(#pip-coin)" stroke="#A96B1C" strokeWidth="5"/><circle cx="299" cy="222" r="34" fill="none" stroke="#FFF0C4" strokeWidth="2" opacity=".8"/><text x="299" y="237" textAnchor="middle" fontSize="42" fontWeight="800" fill="#8A5416">₹</text></g>
    <g className="fp-pip-note-stack">
     <g className="fp-pip-note fp-pip-note-one"><rect x="6" y="263" width="82" height="38" rx="5" fill="#2A806F" stroke="#EAC47E" strokeWidth="2"/><path d="M13 270H80M13 294H80" stroke="#D4EAD8" strokeOpacity=".65" strokeDasharray="3 4"/><text x="47" y="288" textAnchor="middle" fontSize="15" fontWeight="800" fill="#F5E6BD">₹500</text></g>
     <g className="fp-pip-note fp-pip-note-two"><rect x="17" y="276" width="82" height="38" rx="5" fill="#315E8B" stroke="#EAC47E" strokeWidth="2"/><path d="M24 283H91M24 307H91" stroke="#D4EAD8" strokeOpacity=".65" strokeDasharray="3 4"/><text x="58" y="301" textAnchor="middle" fontSize="15" fontWeight="800" fill="#F5E6BD">₹200</text></g>
     <g className="fp-pip-note fp-pip-note-three"><rect x="29" y="289" width="82" height="38" rx="5" fill="#A46C3B" stroke="#F2D391" strokeWidth="2"/><path d="M36 296H103M36 320H103" stroke="#F5E6BD" strokeOpacity=".7" strokeDasharray="3 4"/><text x="70" y="314" textAnchor="middle" fontSize="15" fontWeight="800" fill="#FFF4D6">₹100</text></g>
    </g>
    <g className="fp-pip-ledger"><rect x="8" y="191" width="78" height="58" rx="8" fill="#F2E6CB" stroke="#B98542" strokeWidth="3"/><path d="M20 207H72M20 219H62M20 231H68" stroke="#547D75" strokeWidth="3" strokeLinecap="round"/><circle cx="70" cy="196" r="9" fill="#39D2B1"/><path d="m66 196 3 3 5-6" fill="none" stroke="#0B1020" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></g>
    <path d="M86 348Q67 366 83 380H131Q144 366 129 349M220 349Q205 367 221 380H267Q281 366 264 348" fill="#70413D" stroke="#422A35" strokeWidth="4"/><path d="M155 356H205L199 373H161Z" fill="#C28B46"/><rect x="173" y="355" width="15" height="15" rx="3" fill="#F3D18C"/>
    <path className="fp-pip-spark" d="M47 88 35 76M308 96 322 83M45 173 33 173M53 64 57 52 61 64 73 68 61 72 57 84 53 72 41 68Z" stroke="#2AB9A7" strokeWidth="5" strokeLinecap="round" fill="none"/>
   </g>
  </svg>
 </div>;
}
