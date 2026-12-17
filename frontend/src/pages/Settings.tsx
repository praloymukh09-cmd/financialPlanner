import { useState } from "react";
import { FileSpreadsheet, Pencil, Plus, Trash2 } from "lucide-react";
import { api, type Category } from "../api";
import { Card, CardHead, CategoryModal, PaymentModal, useApp, useSaver } from "../components";
import { Icon, IconBadge } from "../icons";

export default function Settings() {
  const { meta } = useApp();
  const save = useSaver();
  const [path, setPath] = useState(meta.data_path);
  const [editing, setEditing] = useState<{ c?: Category } | null>(null);
  const [addPay, setAddPay] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Settings</p>
          <h1>Make it yours</h1>
        </div>
      </header>

      <Card>
        <CardHead title="Your Excel file" sub="All your data lives in this file. You can open it in Excel any time, but close it before using the app." />
        <div className="file-row">
          <IconBadge name="package" color="#10B981" size={44} />
          <input className="grow" value={path} onChange={(e) => setPath(e.target.value)} spellCheck={false} />
          <button className="btn primary" disabled={path === meta.data_path}
            onClick={() => save(() => api.saveSettings(path), "File location saved")}>
            <FileSpreadsheet size={16} /> Use this file
          </button>
        </div>
        <p className="muted small">Paste a folder or a full path ending in <code>.xlsx</code>. If the file doesn't exist yet, a fresh one is created there. A backup copy is kept in a <code>backups</code> folder next to it.</p>
      </Card>

      <Card>
        <CardHead title="Categories" sub="Need or want decides where a category counts in the 50/30/20 view"
          right={<button className="btn ghost" onClick={() => setEditing({})}><Plus size={16} />New category</button>} />
        <ul className="cat-grid">
          {meta.categories.map((c) => (
            <li key={c.name}>
              <IconBadge name={c.icon} color={c.color} size={40} />
              <div className="grow">
                <strong>{c.name}</strong>
                <span className={`group-tag ${c.group.toLowerCase()}`}>{c.group}</span>
              </div>
              {confirm === c.name ? (
                <span className="confirm">
                  <button className="btn danger sm" onClick={async () => { await save(() => api.deleteCategory(c.name), "Category deleted"); setConfirm(null); }}>Delete</button>
                  <button className="btn ghost sm" onClick={() => setConfirm(null)}>Keep</button>
                </span>
              ) : (
                <span className="row-actions show">
                  <button className="icon-btn sm" onClick={() => setEditing({ c })} aria-label="Edit"><Pencil size={15} /></button>
                  <button className="icon-btn sm" onClick={() => setConfirm(c.name)} aria-label="Delete"><Trash2 size={15} /></button>
                </span>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <CardHead title="Payment methods" right={<button className="btn ghost" onClick={() => setAddPay(true)}><Plus size={16} />New</button>} />
        <div className="tags">
          {meta.payment_methods.map((p) => (
            <span key={p.name} className="tag static">
              <Icon name={p.icon} size={15} />{p.name}
              <button className="tag-x" onClick={() => save(() => api.deletePaymentMethod(p.name), `Removed ${p.name}`)} aria-label={`Remove ${p.name}`}>×</button>
            </span>
          ))}
        </div>
      </Card>

      {editing && <CategoryModal category={editing.c} onClose={() => setEditing(null)} />}
      {addPay && <PaymentModal onClose={() => setAddPay(false)} />}
    </div>
  );
}
