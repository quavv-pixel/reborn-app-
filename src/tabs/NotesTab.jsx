// The Notes tab:
//   - a slim "write a note" box that grows when you tap it, with tag chips
//   - search + tag filters (with counts)
//   - notes grouped Pinned / Today / Yesterday / This week / Earlier
//   - each note: colour stripe for its tag, long ones fold, visible
//     pin / edit / delete, and Undo after a delete
// Pure view: data and changes come in as props from LifeTracker.jsx.
import { useEffect, useMemo, useRef, useState } from 'react';
import { BtnPrimary, dimText, glassCard, inputStyle } from '../components/ui.jsx';
import { NOTE_TAGS, noteTagColor } from '../lib/constants.js';
import { localDateStr } from '../lib/utils.js';
import { Pencil, Pin, Search, Trash2, X } from 'lucide-react';

const FOLD_AT = 180; // characters before a note folds behind "more"
const DAY = 86400000;

// Which group a note falls in, relative to today.
export function noteGroup(note, today) {
  if (note.pinned) return 'Pinned';
  const d = note.createdAt || today;
  if (d === today) return 'Today';
  const yesterday = localDateStr(new Date(new Date(today + 'T00:00:00').getTime() - DAY));
  if (d === yesterday) return 'Yesterday';
  const weekAgo = localDateStr(new Date(new Date(today + 'T00:00:00').getTime() - 6 * DAY));
  if (d >= weekAgo) return 'This week';
  return 'Earlier';
}
const GROUPS = ['Pinned', 'Today', 'Yesterday', 'This week', 'Earlier'];
const shortDate = s => new Date(s + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

function TagChip({ id, on, onClick, count }) {
  const color = id === 'All' ? 'var(--accent)' : id === 'Pinned' ? 'var(--accent)' : noteTagColor(id);
  return (
    <button onClick={onClick} aria-pressed={on}
      className="text-xs px-2.5 py-1.5 flex items-center gap-1.5 whitespace-nowrap flex-shrink-0"
      style={{ border: `1px solid ${on ? 'var(--accent)' : 'var(--border)'}`, background: on ? 'var(--accent-soft)' : 'transparent', color: on ? 'var(--accent)' : 'var(--dim)', borderRadius: 999 }}>
      {id !== 'All' && id !== 'Pinned' && <span className="w-2 h-2" style={{ background: color, borderRadius: 999 }} aria-hidden="true" />}
      {id === 'Pinned' ? '📌 Pinned' : id}
      {count != null && <span style={{ opacity: 0.7 }}>{count}</span>}
    </button>
  );
}

function NoteCard({ nt, today, onPin, onDelete, onSave }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(nt.text);
  const [tag, setTag] = useState(nt.tag);
  const [open, setOpen] = useState(false);
  const long = nt.text.length > FOLD_AT;
  const when = nt.createdAt === today ? 'Today' : shortDate(nt.createdAt || today);

  if (editing) {
    return (
      <li className="p-3" style={{ ...glassCard(14), borderLeft: `4px solid ${noteTagColor(tag)}` }}>
        <textarea className="w-full text-sm px-3 py-2 focus:outline-none resize-none" style={{ ...inputStyle, minHeight: 90 }}
          value={draft} onChange={e => setDraft(e.target.value)} autoFocus aria-label="Edit note" />
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar my-2">
          {NOTE_TAGS.map(t => <TagChip key={t.id} id={t.id} on={tag === t.id} onClick={() => setTag(t.id)} />)}
        </div>
        <div className="flex gap-2">
          <BtnPrimary onClick={() => { if (draft.trim()) onSave({ text: draft.trim(), tag }); setEditing(false); }} style={{ flex: 1 }}>Save</BtnPrimary>
          <button onClick={() => { setEditing(false); setDraft(nt.text); setTag(nt.tag); }} className="text-sm px-4" style={{ ...dimText, background: 'var(--field)' }}>Cancel</button>
        </div>
      </li>
    );
  }

  return (
    <li className="p-3" style={{ ...glassCard(14), borderLeft: `4px solid ${noteTagColor(nt.tag)}` }} data-testid="note">
      <p className="text-sm" style={{ whiteSpace: 'pre-wrap', color: 'var(--text)', wordBreak: 'break-word' }}>
        {long && !open ? nt.text.slice(0, FOLD_AT).trimEnd() + '…' : nt.text}
      </p>
      {long && (
        <button onClick={() => setOpen(!open)} className="text-xs mt-1" style={{ color: 'var(--accent)', background: 'transparent' }}>
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
      <div className="flex items-center gap-1 mt-2">
        <span className="text-[11px] font-medium px-2 py-0.5" style={{ background: 'var(--field)', color: noteTagColor(nt.tag), borderRadius: 999 }}>{nt.tag}</span>
        <span className="text-[11px] flex-1" style={dimText}>{when}</span>
        <button onClick={onPin} className="p-1.5" aria-label={nt.pinned ? 'Unpin note' : 'Pin note'} aria-pressed={!!nt.pinned} style={{ background: 'transparent' }}>
          <Pin size={15} color={nt.pinned ? 'var(--accent)' : 'var(--dim)'} fill={nt.pinned ? 'var(--accent)' : 'none'} />
        </button>
        <button onClick={() => { setDraft(nt.text); setTag(nt.tag); setEditing(true); }} className="p-1.5" aria-label="Edit note" style={{ ...dimText, background: 'transparent' }}><Pencil size={15} /></button>
        <button onClick={onDelete} className="p-1.5" aria-label="Delete note" style={{ ...dimText, background: 'transparent' }}><Trash2 size={15} /></button>
      </div>
    </li>
  );
}

export default function NotesTab({ addNote, deleteNote, restoreNote, updateNote, noteTag, noteText, notesData, setNoteTag, setNoteText, togglePinNote, today }) {
  const notes = notesData.notes;
  const [composing, setComposing] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [undo, setUndo] = useState(null); // { note, index }
  const undoTimer = useRef(null);
  useEffect(() => () => clearTimeout(undoTimer.current), []);

  const counts = useMemo(() => {
    const c = { All: notes.length, Pinned: notes.filter(n => n.pinned).length };
    for (const t of NOTE_TAGS) c[t.id] = notes.filter(n => n.tag === t.id).length;
    return c;
  }, [notes]);

  const q = query.trim().toLowerCase();
  const shown = notes.filter(n =>
    (filter === 'All' || (filter === 'Pinned' ? n.pinned : n.tag === filter))
    && (!q || n.text.toLowerCase().includes(q) || (n.tag || '').toLowerCase().includes(q)));
  const groups = GROUPS.map(g => ({ g, list: shown.filter(n => noteGroup(n, today) === g) })).filter(x => x.list.length);

  const save = () => { if (!noteText.trim()) return; addNote(); setComposing(false); };
  const remove = nt => {
    const index = notes.findIndex(n => n.id === nt.id);
    deleteNote(nt.id);
    setUndo({ note: nt, index });
    clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndo(null), 6000);
  };

  return (
    <div className="md:grid md:grid-cols-[1fr_1.4fr] md:gap-3 md:items-start">
      {/* Write */}
      <section className="mb-3 p-3" style={glassCard(20)} data-testid="note-composer">
        <textarea
          className="w-full text-sm px-3 py-2.5 focus:outline-none resize-none"
          rows={composing || noteText ? 4 : 1}
          style={{ ...inputStyle, minHeight: composing || noteText ? 110 : 0, transition: 'min-height 150ms ease' }}
          value={noteText}
          onFocus={() => setComposing(true)}
          onChange={e => setNoteText(e.target.value)}
          placeholder="Write a note…"
          aria-label="New note"
        />
        {(composing || noteText) && (
          <>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar mt-2" role="group" aria-label="Note tag">
              {NOTE_TAGS.map(t => <TagChip key={t.id} id={t.id} on={noteTag === t.id} onClick={() => setNoteTag(t.id)} />)}
            </div>
            <div className="flex gap-2 mt-2">
              <BtnPrimary onClick={save} style={{ flex: 1, opacity: noteText.trim() ? 1 : 0.5 }}>Save note</BtnPrimary>
              <button onClick={() => { setComposing(false); setNoteText(''); }} className="text-sm px-4" style={{ ...dimText, background: 'var(--field)' }}>Cancel</button>
            </div>
          </>
        )}
      </section>

      <div>
        {notes.length > 0 && (
          <>
            <div className="relative mb-2">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={dimText} />
              <input className="w-full text-sm pl-9 pr-9 py-2.5 focus:outline-none" style={{ ...inputStyle, borderRadius: 999 }}
                value={query} onChange={e => setQuery(e.target.value)} placeholder={`Search ${notes.length} note${notes.length === 1 ? '' : 's'}`} aria-label="Search notes" />
              {query && (
                <button onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2" aria-label="Clear search" style={{ ...dimText, background: 'transparent' }}><X size={15} /></button>
              )}
            </div>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-3 -mx-1 px-1" role="group" aria-label="Filter notes">
              {['All', 'Pinned', ...NOTE_TAGS.map(t => t.id)].filter(id => id === 'All' || counts[id] > 0).map(id => (
                <TagChip key={id} id={id} on={filter === id} count={counts[id]} onClick={() => setFilter(filter === id && id !== 'All' ? 'All' : id)} />
              ))}
            </div>
          </>
        )}

        {notes.length === 0 ? (
          <div className="text-center py-10 px-6" style={dimText}>
            <p className="text-3xl mb-2">🗒️</p>
            <p className="text-sm">Nothing here yet. Jot down anything you don't want to forget: money, your routine, an idea.</p>
          </div>
        ) : groups.length === 0 ? (
          <p className="text-sm text-center py-8" style={dimText}>No notes match{query ? ` "${query}"` : ''}.</p>
        ) : (
          groups.map(({ g, list }) => (
            <div key={g} className="mb-3" data-testid={`notes-group-${g}`}>
              <p className="text-[11px] font-semibold uppercase mb-1.5 px-1" style={{ ...dimText, letterSpacing: 1.2 }}>{g} · {list.length}</p>
              <ul className="space-y-2">
                {list.map(nt => (
                  <NoteCard key={nt.id} nt={nt} today={today}
                    onPin={() => togglePinNote(nt.id)}
                    onDelete={() => remove(nt)}
                    onSave={fields => updateNote(nt.id, fields)} />
                ))}
              </ul>
            </div>
          ))
        )}
      </div>

      {undo && (
        <div className="fixed inset-x-0 z-40 flex justify-center px-4" style={{ bottom: 'calc(76px + env(safe-area-inset-bottom, 0px))' }}>
          <div className="flex items-center gap-3 pl-4 pr-2 py-2 text-sm" role="status"
            style={{ background: 'var(--text)', color: 'var(--bg)', borderRadius: 999, boxShadow: '0 6px 24px rgba(0,0,0,.25)' }}>
            Note deleted
            <button onClick={() => { restoreNote(undo.note, undo.index); setUndo(null); }} className="text-sm font-semibold px-3 py-1"
              style={{ color: 'var(--bg)', background: 'transparent', textDecoration: 'underline' }}>Undo</button>
          </div>
        </div>
      )}
    </div>
  );
}
