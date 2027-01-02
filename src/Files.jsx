// Carpetas de archivos privados de oficina (clientes, proveedores, personal, vehículos, empresa).
import React, { useState } from "react";
import { Upload, Download, Trash2 } from "lucide-react";
import { list, insert, remove, uid, upload, signedBlob, download, fecha, checkFile, ext, FILE_TYPES } from "./core.js";
import { Panel, Btn, Table, FormModal, useApp, useLoad, useRun } from "./ui.jsx";

export function Files({ entity, entityId = null, folders = ["General"], title = "Archivos" }) {
  const app = useApp();
  const [rows, again] = useLoad(async () => (await list("sp_biz_files", { entity })).filter((f) => !entityId || f.entity_id === entityId), [entity, entityId]);
  const [add, setAdd] = useState(false), [, run] = useRun();
  const open = (f) => run(async () => download(await signedBlob(f.path), `${f.title}.${f.path.split(".").pop()}`));
  return (
    <Panel title={title} actions={<Btn small gold icon={Upload} onClick={() => setAdd(true)}>Subir archivo</Btn>}>
      <Table rows={rows} empty="Sin archivos." cols={[{ t: "Carpeta", r: (f) => f.folder }, { t: "Título", r: (f) => f.title }, { t: "Fecha", r: (f) => fecha(f.created_at), v: (f) => f.created_at },
        { t: "", r: (f) => <span className="row-actions"><Btn small icon={Download} onClick={() => open(f)}>Abrir</Btn><Btn small danger icon={Trash2} aria-label="Quitar" onClick={() => confirm("¿Quitar este archivo de la carpeta?") && run(async () => { await remove("sp_biz_files", f.id); again(); })} /></span> }]} />
      {add && <FormModal title="Subir archivo (PDF, JPG o PNG)" onClose={() => setAdd(false)} initial={{ folder: folders[0] }}
        fields={[{ k: "file", label: "Archivo", type: "file", accept: FILE_TYPES, required: true, wide: true }, { k: "title", label: "Título" }, { k: "folder", label: "Carpeta", list: folders }]}
        onSave={async (v) => {
          const f = checkFile(v.file);
          const path = await upload(`${app.org.id}/oficina/${entity}/${uid()}.${ext(f)}`, f);
          await insert("sp_biz_files", { id: uid(), entity, entity_id: entityId, folder: v.folder || "General", title: v.title || f.name.replace(/\.[^.]+$/, ""), path });
          again();
        }} />}
    </Panel>
  );
}
