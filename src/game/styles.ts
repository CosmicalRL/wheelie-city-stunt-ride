// The game's own stylesheet, injected at mount so the same code runs inside the site
// and inside the single-file HTML build. Sizes scale with --u (set from the screen size).
export const CSS = `
.wk{position:fixed;inset:0;overflow:hidden;background:#090b1c;color:#fff;font-family:"Hanken Grotesk",system-ui,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;--u:1;--red:#ff3b30;--green:#3ddc84;--sb:env(safe-area-inset-bottom,0px);--sl:env(safe-area-inset-left,0px);--sr:env(safe-area-inset-right,0px);--st:env(safe-area-inset-top,0px)}
.wk *{box-sizing:border-box}
.wk canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.wk button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;touch-action:none}
.wk [hidden]{display:none!important}
.wk-d{font-family:Unbounded,system-ui,sans-serif;font-weight:900}

.wk-round{position:absolute;border-radius:50%;background:rgba(18,18,26,.58);border:1.5px solid rgba(255,255,255,.16);font-weight:700;font-size:calc(15px*var(--u));display:grid;place-items:center;text-align:center;line-height:1.05;transition:background .08s,transform .08s}
.wk-round.on{background:#f4f4f6;color:#111;transform:scale(.95)}
.wk-gas,.wk-brake{width:calc(112px*var(--u));height:calc(112px*var(--u));bottom:calc(14px*var(--u) + var(--sb));border-color:rgba(255,59,48,.75);font-size:calc(18px*var(--u))}
.wk-gas{right:calc(14px*var(--u) + var(--sr))}
.wk-brake{left:calc(14px*var(--u) + var(--sl))}
.wk-gas.on{background:var(--red);color:#fff}
.wk-tricks{position:absolute;display:grid;grid-template-columns:repeat(2,auto);gap:calc(6px*var(--u));right:calc(136px*var(--u) + var(--sr));bottom:calc(14px*var(--u) + var(--sb))}
.wk-tricks .wk-round{position:static;width:calc(68px*var(--u));height:calc(68px*var(--u));font-size:calc(12.5px*var(--u));padding:calc(6px*var(--u))}
.wk-pause{top:calc(10px*var(--u) + var(--st));right:calc(12px*var(--u) + var(--sr));width:calc(44px*var(--u));height:calc(44px*var(--u))}
.wk-pause i{display:block;width:calc(14px*var(--u));height:calc(16px*var(--u));border-left:calc(4.5px*var(--u)) solid #fff;border-right:calc(4.5px*var(--u)) solid #fff}

.wk-menu{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;gap:calc(13px*var(--u));padding:calc(20px*var(--u)) calc(28px*var(--u));padding-left:calc(28px*var(--u) + var(--sl));background:linear-gradient(90deg,rgba(6,6,12,.9),rgba(6,6,12,.5) 42%,rgba(6,6,12,0) 72%)}
.wk-title{margin:0;font-size:calc(46px*var(--u));line-height:.92;letter-spacing:-.02em;text-transform:uppercase}
.wk-title span{display:block;color:var(--red);font-size:.64em}
.wk-stripe{width:min(calc(310px*var(--u)),72%);height:calc(5px*var(--u));background:repeating-linear-gradient(-55deg,var(--red) 0 11px,#fff 11px 17px)}
.wk-sub{margin:0;color:rgba(255,255,255,.72);font-size:calc(15px*var(--u));font-weight:600}
.wk-sub b{color:#fff}
.wk-sub em{font-style:normal;color:var(--green);font-weight:800}
.wk-nav{display:flex;flex-direction:column;align-items:flex-start;gap:calc(2px*var(--u))}
.wk-nav button{font-size:calc(20px*var(--u));padding:calc(5px*var(--u)) calc(14px*var(--u)) calc(5px*var(--u)) 0;text-align:left;line-height:1.1}
.wk-nav button:first-child{font-size:calc(38px*var(--u));padding-bottom:calc(8px*var(--u))}
.wk-nav button:active{color:var(--red)}
@media (orientation:portrait){
.wk-tricks{grid-template-columns:repeat(4,auto);right:auto;left:50%;transform:translateX(-50%);bottom:calc(138px*var(--u) + var(--sb))}
.wk-menu{justify-content:flex-start;padding-top:calc(30px*var(--u) + var(--st));padding-bottom:calc(24px*var(--u) + var(--sb));background:linear-gradient(180deg,rgba(6,6,12,.88),rgba(6,6,12,0) 36%,rgba(6,6,12,0) 62%,rgba(6,6,12,.9))}
.wk-nav{margin-top:auto}
}

.wk-veil{position:absolute;inset:0;display:grid;place-items:center;padding:14px;background:rgba(6,6,12,.74);backdrop-filter:blur(6px)}
.wk-panel{width:min(560px,100%);max-height:100%;overflow-y:auto;touch-action:pan-y;background:#14141d;border:1px solid rgba(255,255,255,.12);border-radius:18px;padding:18px;box-shadow:0 10px 0 rgba(0,0,0,.4)}
.wk-panel button{touch-action:pan-y}
.wk-panel h2{font-family:Unbounded,system-ui,sans-serif;font-weight:900;font-size:24px;line-height:1.05;margin:0}
.wk-panel h3{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:rgba(255,255,255,.55);margin:18px 0 8px;font-weight:700}
.wk-panel p{margin:8px 0 0;color:rgba(255,255,255,.75);font-size:15px;line-height:1.45}
.wk-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
.wk-cash{color:var(--green);font-weight:800;font-size:18px;white-space:nowrap}
.wk-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}
.wk-cta,.wk-ghost{font-weight:800;border-radius:999px;padding:0 20px;font-size:15px;min-height:46px}
.wk .wk-cta{background:var(--red);color:#fff}
.wk .wk-ghost{border:1.5px solid rgba(255,255,255,.28)}
.wk .wk-cta:disabled,.wk .wk-ghost:disabled{opacity:.42;cursor:default}
.wk-big{font-family:Unbounded,system-ui,sans-serif;font-weight:900;font-size:44px;line-height:1;margin-top:14px}
.wk-big small{font-family:"Hanken Grotesk",system-ui,sans-serif;font-size:16px;font-weight:700;color:rgba(255,255,255,.6);margin-left:6px}
.wk-badge{display:inline-block;margin-top:10px;background:var(--green);color:#06140b;font-weight:800;font-size:13px;border-radius:999px;padding:4px 10px}
.wk-bike{border:1.5px solid rgba(255,255,255,.12);border-radius:14px;padding:12px;margin-top:8px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center}
.wk-bike.sel{border-color:var(--green)}
.wk-bike strong{font-size:17px}
.wk-bike p{margin:2px 0 8px;font-size:13px}
.wk-stat{display:grid;grid-template-columns:62px minmax(0,1fr);align-items:center;gap:8px;font-size:11px;color:rgba(255,255,255,.6);margin-top:4px}
.wk-stat div{height:5px;border-radius:3px;background:rgba(255,255,255,.14);overflow:hidden}
.wk-stat div i{display:block;height:100%;background:#fff}
.wk-paints{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.wk .wk-paint{border:1.5px solid rgba(255,255,255,.12);border-radius:12px;padding:10px 6px;display:flex;flex-direction:column;align-items:center;gap:5px;font-size:12px;font-weight:700}
.wk .wk-paint.sel{border-color:var(--green)}
.wk .wk-paint:disabled{opacity:.42;cursor:default}
.wk-paint i{width:30px;height:30px;border-radius:50%;border:2px solid rgba(255,255,255,.5)}
.wk-paint span{color:rgba(255,255,255,.6);font-weight:600}
.wk-list{margin:10px 0 0;padding:0;list-style:none}
.wk-list li{padding:8px 0;border-top:1px solid rgba(255,255,255,.1);font-size:14.5px;line-height:1.4;color:rgba(255,255,255,.82)}
.wk-list b{color:#fff}
`;
