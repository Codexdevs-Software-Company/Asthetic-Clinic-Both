import { useState } from 'react';
import { api } from '../client.js';
import { useDesk, PageHead } from '../App.jsx';
import { Btn, ErrorNote, Field, Loading, Modal, fmtStamp, toast, useLoad } from '../ui.jsx';

export default function Staff() {
  const { me } = useDesk();
  return (
    <>
      <PageHead title="Staff & account" sub={me.role === 'admin' ? 'Your password, and who can sign in to this dashboard.' : 'Your password.'} />
      <div className="cols cols-even">
        <Password />
        {me.role === 'admin' ? <AddUser /> : <section className="card"><h2 className="card-title">Staff accounts</h2><p className="muted small">Only an admin can add or remove staff. Ask the clinic admin if someone needs access.</p></section>}
      </div>
      {me.role === 'admin' && <Users />}
    </>
  );
}

function Password() {
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (f.next.length < 10) return setErr('Use at least 10 characters.');
    if (f.next !== f.again) return setErr('The new passwords do not match.');
    setBusy(true);
    try { await api.changePassword(f.current, f.next); toast('Password changed'); setF({ current: '', next: '', again: '' }); } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  return (
    <form className="card" onSubmit={submit}>
      <h2 className="card-title">Change your password</h2>
      <div className="fields fields-1">
        <Field label="Current password"><input type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></Field>
        <Field label="New password" hint="At least 10 characters. A short sentence works well."><input type="password" autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></Field>
        <Field label="Repeat new password"><input type="password" autoComplete="new-password" value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} /></Field>
      </div>
      {err && <p className="form-err">{err}</p>}
      <div className="row-actions"><span /><Btn type="submit" icon="lock" disabled={busy || !f.current || !f.next}>Change password</Btn></div>
    </form>
  );
}

function AddUser() {
  const { changed } = useDesk();
  const blank = { name: '', email: '', role: 'staff', password: '' };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try { const u = await api.addUser(f); toast(`${u.name} can now sign in`); setF(blank); changed(); } catch (e2) { toast(e2.message, 'warn'); } finally { setBusy(false); }
  };
  return (
    <form className="card" onSubmit={submit}>
      <h2 className="card-title">Add a staff member</h2>
      <div className="fields">
        <Field label="Name"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Role" hint={f.role === 'admin' ? 'Everything, incl. staff accounts, doctors and erasing data' : 'Appointments, patients, schedules, time off, messages, reports'}><select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="staff">Staff</option><option value="admin">Admin</option></select></Field>
        <Field label="Temporary password" hint="10+ characters. Share it privately; they can change it."><input value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="off" /></Field>
      </div>
      <div className="row-actions"><span /><Btn type="submit" icon="plus" disabled={busy || !f.name || !f.email || f.password.length < 10}>Add staff member</Btn></div>
    </form>
  );
}

function Users() {
  const { me, version, changed } = useDesk();
  const list = useLoad(() => api.users(), [version]);
  const [sel, setSel] = useState(null); // { user, action: 'off' | 'on' | 'reset' | 'role' }
  const [pw, setPw] = useState('');
  const run = async (body, done) => { try { await api.updateUser(sel.user.id, body); toast(done); setSel(null); setPw(''); changed(); } catch (e) { toast(e.message, 'warn'); } };
  return (
    <section className="card card-flush">
      <header className="card-h pad"><h2>Who can sign in</h2></header>
      <ErrorNote error={list.error} onRetry={list.reload} />
      {!list.data ? <Loading /> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Last sign-in</th><th /></tr></thead>
          <tbody>{list.data.map((u) => (
            <tr key={u.id} className={`static ${u.active ? '' : 'is-off'}`}><td><b>{u.name}</b>{u.id === me.id && <small>You</small>}{!u.active && <small>No access</small>}</td><td>{u.email}</td><td>{u.role === 'admin' ? 'Admin' : 'Staff'}</td><td>{fmtStamp(u.lastLoginAt)}</td>
              <td className="num nowrap">{u.id !== me.id && (u.active ? <>
                <Btn small variant="ghost" icon="lock" onClick={() => setSel({ user: u, action: 'reset' })}>Reset password</Btn>
                <Btn small variant="ghost" icon="refresh" onClick={() => setSel({ user: u, action: 'role' })}>Make {u.role === 'admin' ? 'staff' : 'admin'}</Btn>
                <Btn small variant="ghost" icon="ban" onClick={() => setSel({ user: u, action: 'off' })}>Remove access</Btn>
              </> : <Btn small variant="ghost" icon="check" onClick={() => setSel({ user: u, action: 'on' })}>Restore access</Btn>)}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      {sel?.action === 'off' && (
        <Modal title={`Remove ${sel.user.name}'s access?`} onClose={() => setSel(null)}>
          <p>{sel.user.email} is signed out everywhere and can no longer sign in. Their past actions stay in the activity log. You can restore access later.</p>
          <div className="modal-actions"><Btn variant="ghost" onClick={() => setSel(null)}>Keep</Btn><Btn variant="danger" icon="ban" onClick={() => run({ active: false }, 'Access removed')}>Remove access</Btn></div>
        </Modal>
      )}
      {sel?.action === 'on' && (
        <Modal title={`Restore ${sel.user.name}'s access?`} onClose={() => setSel(null)}>
          <p>They can sign in again with their existing password. Reset it if you are not sure they still have it.</p>
          <div className="modal-actions"><Btn variant="ghost" onClick={() => setSel(null)}>Cancel</Btn><Btn icon="check" onClick={() => run({ active: true }, 'Access restored')}>Restore access</Btn></div>
        </Modal>
      )}
      {sel?.action === 'role' && (
        <Modal title={`Make ${sel.user.name} ${sel.user.role === 'admin' ? 'staff' : 'an admin'}?`} onClose={() => setSel(null)}>
          <p>{sel.user.role === 'admin' ? 'Staff can manage appointments, patients, schedules and messages, but not staff accounts, doctor profiles, treatments or the activity log.' : 'Admins can do everything, including managing staff accounts and erasing patient data.'} They will be asked to sign in again.</p>
          <div className="modal-actions"><Btn variant="ghost" onClick={() => setSel(null)}>Cancel</Btn><Btn icon="check" onClick={() => run({ role: sel.user.role === 'admin' ? 'staff' : 'admin' }, 'Role changed')}>Change role</Btn></div>
        </Modal>
      )}
      {sel?.action === 'reset' && (
        <Modal title={`New password for ${sel.user.name}`} onClose={() => setSel(null)}>
          <Field label="Temporary password" hint="10+ characters. Share it privately; they can change it after signing in."><input value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" autoFocus /></Field>
          <div className="modal-actions"><Btn variant="ghost" onClick={() => setSel(null)}>Cancel</Btn><Btn icon="lock" disabled={pw.length < 10} onClick={() => run({ password: pw }, 'Password reset; they have been signed out')}>Set password</Btn></div>
        </Modal>
      )}
    </section>
  );
}
