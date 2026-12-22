.machine-card-hero{display:grid;grid-template-columns:112px minmax(0,1fr) 156px;align-items:center;gap:22px;padding:22px;border:1px solid var(--border);border-radius:16px;background:var(--surface-muted);margin:18px 0}
.machine-card-photo-wrap{width:112px;height:112px;border-radius:13px;overflow:hidden;background:var(--accent-soft);display:grid;place-items:center;color:var(--accent);font-weight:800;letter-spacing:1px}
.machine-card-photo-wrap img{width:100%;height:100%;object-fit:cover}
.machine-card-photo-wrap img[hidden],.machine-card-photo-wrap [hidden]{display:none!important}
.machine-card-identity{min-width:0}.machine-card-identity .eyebrow{margin:8px 0 3px}
.machine-card-identity h3{font-size:clamp(20px,3vw,27px);font-weight:750;letter-spacing:-.7px;overflow-wrap:anywhere;margin:0 0 5px}
.machine-card-identity p{margin:3px 0;color:var(--muted);font-size:13px}
.machine-card-status{display:inline-flex;padding:5px 10px;border-radius:99px;background:var(--surface);border:1px solid var(--border);font-size:11px;font-weight:700}
.machine-card-status[data-status=online]{color:#16845c;border-color:#37a87566}.machine-card-status[data-status=offline]{color:#c34d49;border-color:#d65b5766}.machine-card-status[data-status=disabled]{color:var(--muted)}
.machine-card-qr{display:grid;justify-items:center;gap:7px;padding:10px;background:#fff;border:1px solid #e3e8ec;border-radius:12px;color:#263743}
.machine-card-qr>div{width:132px;height:132px;display:grid;place-items:center}.machine-card-qr canvas,.machine-card-qr img{max-width:100%;height:auto}
.machine-card-qr small{font-size:10px;color:#607384}
.machine-card-toolbar{display:flex;justify-content:flex-end;gap:8px;margin:0 0 16px}
#device-photo-status[data-state=error]{color:#c34d49}#device-photo-status[data-state=success]{color:#16845c}
@media(max-width:680px){.machine-card-hero{grid-template-columns:76px minmax(0,1fr);gap:14px;padding:14px}.machine-card-photo-wrap{width:76px;height:76px}.machine-card-qr{grid-column:1/-1;grid-template-columns:1fr auto;justify-items:start;align-items:center}.machine-card-qr>div{width:100px;height:100px}.machine-card-qr canvas,.machine-card-qr img{width:100px!important;height:100px!important}.machine-card-toolbar{flex-wrap:wrap}.machine-card-toolbar button{flex:1}}
@media print{
 @page{size:A4;margin:14mm}
 body *{visibility:hidden!important}
 #device-details-dialog[open],#device-details-dialog[open] *{visibility:visible!important}
 #device-details-dialog[open]{position:absolute!important;inset:0!important;width:100%!important;max-width:none!important;max-height:none!important;height:auto!important;overflow:visible!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:#fff!important;color:#172630!important}
 #device-details-dialog::backdrop{display:none!important}
 #device-details-dialog .history-panel,#device-details-dialog .dialog-actions,#device-details-dialog .machine-card-toolbar,#device-details-dialog .icon-button,#device-details-dialog #device-hidden-hint{display:none!important}
 #device-details-dialog .dialog-header{border:0!important;padding:0 0 10px!important}
 #device-details-dialog .machine-card-hero{break-inside:avoid;background:#f7f9fb!important}
 #device-details-dialog .device-details-grid{break-inside:avoid}
 #device-details-dialog .machine-card-status{color:#172630!important}
}

.machine-card-pairing{display:grid;grid-template-columns:minmax(0,1fr) 240px;align-items:center;gap:14px;padding:16px;margin:12px 0;border:1px solid var(--border);border-radius:14px;background:var(--surface-muted)}
.machine-card-pairing[hidden]{display:none!important}
.machine-card-pairing p,.machine-card-pairing small{color:var(--muted);font-size:12px}
.machine-card-pairing>div:nth-child(2){justify-self:center;padding:10px;background:#fff;border-radius:10px}
.machine-card-pairing canvas,.machine-card-pairing img{display:block;max-width:100%;height:auto}
@media(max-width:620px){.machine-card-pairing{grid-template-columns:1fr}.machine-card-pairing>div:nth-child(2){justify-self:start}}
@media print{.machine-card-pairing{display:none!important}}

/* Karta maszyny: szerszy dialog i pełne łamanie długich nazw hostów. */
.device-details-dialog{width:min(1120px,calc(100vw - 36px));max-width:1120px}
.device-details-dialog .machine-card-hero{grid-template-columns:112px minmax(0,1fr) 156px}
.machine-card-identity{min-width:0;max-width:none}
.machine-card-identity h3{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere;word-break:normal;line-height:1.2}
.lanwatch-group-card-dialog{width:min(1180px,calc(100vw - 32px));max-width:1180px}
.group-card-preview{padding:18px;border:1px solid var(--border);border-radius:14px;background:var(--surface-muted);overflow:hidden}
.group-card-preview-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:16px}
.group-card-preview-heading h3{margin:0;font-size:clamp(20px,3vw,28px);overflow-wrap:anywhere}
.group-card-preview-heading>span{white-space:nowrap;padding:6px 10px;border-radius:20px;background:var(--surface);font-size:12px;font-weight:700}
.group-card-table-wrap{max-height:55vh;overflow:auto}
.group-card-table-wrap table{min-width:760px}
.group-card-table-wrap td{overflow-wrap:anywhere}
@media(max-width:680px){.device-details-dialog{width:calc(100vw - 18px);max-width:none}.device-details-dialog .machine-card-hero{grid-template-columns:76px minmax(0,1fr);}.lanwatch-group-card-dialog{width:calc(100vw - 18px)}.group-card-preview{padding:12px}}
@media print{.lanwatch-group-card-dialog{display:none!important}}

/* Group card preview is always a top-level modal, never part of a view panel. */
#lanwatch-group-card-dialog{position:fixed;inset:0;margin:auto;max-height:min(88vh,900px);overflow:auto;z-index:1000}#lanwatch-group-card-dialog[open]{display:block}#lanwatch-group-card-dialog::backdrop{background:rgba(8,15,28,.62)}
