// The "Who's this?" screen: create, unlock, rename, delete, export and import profiles.
import { BtnPrimary, SecretInput, dimText, glassCard } from './ui.jsx';
import AccountPanel from './AccountPanel.jsx';
import StatsSwitch from './StatsSwitch.jsx';
import { LogoMark } from './Logo.jsx';
import { cloudConfigured } from '../sync/cloud.js';
import { useState } from 'react';
import { Dumbbell, ListChecks, Wallet } from 'lucide-react';
import { isNativeApp, legalUrl } from '../platform.js';

export default function ProfilePicker({ confirmResetProfilePassword, confirmDeleteProfile, confirmExportProfile, confirmImportLocked, confirmNewProfile, confirmRenameProfile, confirmUnlock, handleImportFile, importFileRef, newProfileName, openUnlock, pickerError, pickerMode, pickerPassword, pickerPassword2, pickerTarget, profileList, profileListLoading, setNewProfileName, setPickerError, setPickerMode, setPickerPassword, setPickerPassword2 }) {
    const [accountPassword, setAccountPassword] = useState('');
    const pwInputStyle = { background: 'var(--field)', border: '1px solid var(--border)', color: 'var(--text)' };
    return (
      <div className="brand-zone min-h-screen flex flex-col" style={{ background: 'radial-gradient(130% 46% at 50% -6%, var(--glow-soft), transparent 72%), var(--bg)', color: 'var(--text)' }}>
        <div className="flex flex-col items-center px-4 pb-2" style={{ paddingTop: 'max(56px, calc(env(safe-area-inset-top) + 32px))' }}>
          <LogoMark size={72} />
          <div className="brand-text font-display mt-3" style={{ fontSize: 34, fontWeight: 800, letterSpacing: '0.05em', lineHeight: 1 }}>REBORN</div>
          <p className="text-sm mt-1.5 font-semibold" style={dimText}>Every day is a fresh start.</p>
          {/* What the app is, in one glance, before anyone signs in. */}
          {pickerMode === 'list' && (
            <div className="flex gap-2 mt-4" aria-hidden="true">
              {[[ListChecks, 'Habits'], [Dumbbell, 'Gym'], [Wallet, 'Money']].map(([Icon, label]) => (
                <span key={label} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold"
                  style={{ background: 'var(--field)', border: '1px solid var(--border)', borderRadius: 999, color: 'var(--dim)' }}>
                  <Icon size={13} style={{ color: 'var(--accent)' }} />{label}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 w-full max-w-sm mx-auto px-4 pt-6" style={{ paddingBottom: 'max(40px, env(safe-area-inset-bottom))' }}>
          {pickerMode === 'list' && (
            <>
              <h1 className="text-2xl font-bold mb-1">Who's this?</h1>
              <p className="text-xs mb-5" style={dimText}>
                {cloudConfigured
                  ? 'Pick your profile, or make a new one. Sign in below to keep everything backed up.'
                  : 'Pick your profile, or make a new one. Each profile has its own password.'}
              </p>
              {profileListLoading ? (
                <p className="text-sm" style={dimText}>Loading profiles…</p>
              ) : (
                <>
                  {profileList.length > 0 && (
                    <div className="space-y-2 mb-4">
                      {profileList.map(p => (
                        <button key={p.name} onClick={() => openUnlock(p.name)}
                          className="w-full text-left px-4 py-3 text-sm flex items-center justify-between"
                          style={glassCard(18, '--panel')}>
                          <span>{p.name}</span>
                          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)', boxShadow: '0 0 8px var(--accent)' }} />
                        </button>
                      ))}
                    </div>
                  )}
                  <button onClick={() => { setPickerMode('new'); setNewProfileName(''); setPickerPassword(''); setPickerPassword2(''); setPickerError(''); }}
                    className="w-full text-base font-bold px-4 py-3.5 rounded-full"
                    style={{ border: 'none', color: 'var(--on-accent)', background: 'var(--accent)' }}>
                    + New profile
                  </button>
                  <button onClick={() => { setPickerError(''); importFileRef.current && importFileRef.current.click(); }}
                    className="w-full text-xs mt-3" style={dimText}>
                    Import a profile from a backup file
                  </button>
                  <input ref={importFileRef} type="file" accept=".json,application/json" style={{ display: 'none' }}
                    onChange={e => { const f = e.target.files && e.target.files[0]; if (f) handleImportFile(f); e.target.value = ''; }} />
                  {pickerError && <p className="text-xs mt-2 text-center" style={{ color: 'var(--danger, #f87171)' }}>{pickerError}</p>}
                  <AccountPanel />
                  <StatsSwitch />
                  <p className="text-xs mt-6 text-center" style={dimText}>
                    <a href={legalUrl('privacy')} target={isNativeApp ? '_blank' : undefined} rel="noreferrer" style={{ textDecoration: 'underline' }}>Privacy</a>
                    {' · '}
                    <a href={legalUrl('terms')} target={isNativeApp ? '_blank' : undefined} rel="noreferrer" style={{ textDecoration: 'underline' }}>Terms</a>
                    {/* Nothing is sold in the store app, so no refund page there. */}
                    {!isNativeApp && <>{' · '}<a href={legalUrl('refund')} style={{ textDecoration: 'underline' }}>Refunds</a></>}
                  </p>
                </>
              )}
            </>
          )}

          {pickerMode === 'new' && (
            <>
              <div className="text-2xl font-bold font-display mb-1">New profile</div>
              <p className="text-xs mb-4" style={dimText}>Pick a name and a password — you'll need both to get back in.</p>
              <div className="space-y-2 mb-2">
                <input className="w-full text-sm px-3 py-2 focus:outline-none" style={pwInputStyle}
                  value={newProfileName} onChange={e => setNewProfileName(e.target.value)} placeholder="Name" autoFocus />
                <SecretInput className="w-full text-sm px-3 py-2 focus:outline-none" style={pwInputStyle}
                  value={pickerPassword} onChange={e => setPickerPassword(e.target.value)} placeholder="Password" />
                <SecretInput className="w-full text-sm px-3 py-2 focus:outline-none" style={pwInputStyle}
                  value={pickerPassword2} onChange={e => setPickerPassword2(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') confirmNewProfile(); }}
                  placeholder="Confirm password" />
              </div>
              {pickerError && <p className="text-xs mb-2" style={{ color: 'var(--danger, #f87171)' }}>{pickerError}</p>}
              <div className="flex gap-2">
                <BtnPrimary onClick={confirmNewProfile}>Create</BtnPrimary>
                <button onClick={() => setPickerMode('list')} className="text-sm px-3 py-2" style={dimText}>Back</button>
              </div>
            </>
          )}

          {pickerMode === 'unlock' && (
            <>
              <div className="text-2xl font-bold font-display mb-1">{pickerTarget}</div>
              <p className="text-xs mb-4" style={dimText}>Enter your password.</p>
              <SecretInput className="w-full text-sm px-3 py-2 focus:outline-none mb-2" style={pwInputStyle}
                value={pickerPassword} onChange={e => setPickerPassword(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') confirmUnlock(); }}
                placeholder="Password" autoFocus />
              {pickerError && <p className="text-xs mb-2" style={{ color: 'var(--danger, #f87171)' }}>{pickerError}</p>}
              <div className="flex gap-2">
                <BtnPrimary onClick={confirmUnlock}>Unlock</BtnPrimary>
                <button onClick={() => setPickerMode('list')} className="text-sm px-3 py-2" style={dimText}>Back</button>
              </div>
              <button onClick={() => { setPickerPassword(''); setPickerError(''); setPickerMode('export'); }}
                data-testid="export-backup" className="w-full text-sm font-semibold mt-5 px-4"
                style={{ minHeight: 44, borderRadius: 999, border: '1px solid var(--accent)', color: 'var(--accent)', background: 'transparent' }}>Export backup (save a copy of my data)</button>
              <div className="flex gap-4 mt-4 flex-wrap">
                <button onClick={() => { setPickerPassword(''); setPickerPassword2(''); setAccountPassword(''); setPickerError(''); setPickerMode('forgot'); }}
                  className="text-xs" style={dimText}>Forgot password?</button>
                <button onClick={() => { setNewProfileName(pickerTarget); setPickerPassword(''); setPickerError(''); setPickerMode('rename'); }}
                  className="text-xs" style={dimText}>Rename profile</button>
                <button onClick={() => { setPickerPassword(''); setPickerError(''); setPickerMode('delete'); }}
                  className="text-xs" style={{ color: 'var(--danger, #f87171)' }}>Delete profile</button>
              </div>
            </>
          )}

          {pickerMode === 'forgot' && (
            <>
              <div className="text-2xl font-bold font-display mb-1">Reset “{pickerTarget}”</div>
              {cloudConfigured ? (
                <>
                  <p className="text-xs mb-4" style={dimText}>
                    Enter your <b>account</b> password to prove it's you, then choose a new password for this profile. Works for profiles you've opened at least once while signed in.
                  </p>
                  <input type="password" className="w-full text-sm px-3 py-2 focus:outline-none mb-2" style={pwInputStyle}
                    value={accountPassword} onChange={e => setAccountPassword(e.target.value)}
                    placeholder="Account password" autoComplete="current-password" autoFocus />
                  <SecretInput className="w-full text-sm px-3 py-2 focus:outline-none mb-2" style={pwInputStyle}
                    value={pickerPassword} onChange={e => setPickerPassword(e.target.value)}
                    placeholder="New profile password" />
                  <SecretInput className="w-full text-sm px-3 py-2 focus:outline-none mb-2" style={pwInputStyle}
                    value={pickerPassword2} onChange={e => setPickerPassword2(e.target.value)}
                    placeholder="Confirm new profile password" />
                  {pickerError && <p className="text-xs mb-2" style={{ color: 'var(--danger, #f87171)' }}>{pickerError}</p>}
                  <div className="flex gap-2">
                    <BtnPrimary onClick={() => confirmResetProfilePassword(accountPassword)}>Reset password</BtnPrimary>
                    <button onClick={() => { setPickerError(''); setPickerMode('unlock'); }} className="text-sm px-3 py-2" style={dimText}>Back</button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs mb-4" style={dimText}>
                    Profile passwords are scrambled on this device and never sent anywhere, so they can't be recovered. If you have a backup file you can import it under a different name, or delete this profile and start fresh.
                  </p>
                  <button onClick={() => { setPickerError(''); setPickerMode('unlock'); }} className="text-sm px-3 py-2" style={dimText}>Back</button>
                </>
              )}
            </>
          )}

          {pickerMode === 'export' && (
            <>
              <div className="text-2xl font-bold font-display mb-1">Export {pickerTarget}</div>
              <p className="text-xs mb-4" style={dimText}>
                Saves a backup file with everything in this profile, locked with this profile's password, so nobody who finds the file can read it. To restore it on another phone or link, tap "Import a profile from a backup file", pick the file and type the same password.
              </p>
              <SecretInput className="w-full text-sm px-3 py-2 focus:outline-none mb-2" style={pwInputStyle}
                value={pickerPassword} onChange={e => setPickerPassword(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') confirmExportProfile(); }}
                placeholder="Password" autoFocus />
              {pickerError && <p className="text-xs mb-2" style={{ color: 'var(--danger, #f87171)' }}>{pickerError}</p>}
              <div className="flex gap-2">
                <BtnPrimary onClick={confirmExportProfile}>{isNativeApp ? 'Save backup' : 'Download backup'}</BtnPrimary>
                <button onClick={() => { setPickerError(''); setPickerMode('unlock'); }} className="text-sm px-3 py-2" style={dimText}>Back</button>
              </div>
            </>
          )}

          {pickerMode === 'import' && (
            <>
              <div className="text-2xl font-bold font-display mb-1">Import {pickerTarget}</div>
              <p className="text-xs mb-4" style={dimText}>
                This backup is locked. Type the password of the profile that made it.
              </p>
              <SecretInput className="w-full text-sm px-3 py-2 focus:outline-none mb-2" style={pwInputStyle}
                value={pickerPassword} onChange={e => setPickerPassword(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') confirmImportLocked(); }}
                placeholder="Password" aria-label="Backup password" autoFocus />
              {pickerError && <p className="text-xs mb-2" style={{ color: 'var(--danger, #f87171)' }}>{pickerError}</p>}
              <div className="flex gap-2">
                <BtnPrimary onClick={confirmImportLocked}>Unlock and import</BtnPrimary>
                <button onClick={() => { setPickerError(''); setPickerMode('list'); }} className="text-sm px-3 py-2" style={dimText}>Back</button>
              </div>
            </>
          )}

          {pickerMode === 'rename' && (
            <>
              <div className="text-2xl font-bold font-display mb-1">Rename {pickerTarget}</div>
              <p className="text-xs mb-4" style={dimText}>Everything stays exactly as it is — only the name changes. Your password stays the same too.</p>
              <div className="space-y-2 mb-2">
                <input className="w-full text-sm px-3 py-2 focus:outline-none" style={pwInputStyle}
                  value={newProfileName} onChange={e => setNewProfileName(e.target.value)} placeholder="New name" autoFocus />
                <SecretInput className="w-full text-sm px-3 py-2 focus:outline-none" style={pwInputStyle}
                  value={pickerPassword} onChange={e => setPickerPassword(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') confirmRenameProfile(); }}
                  placeholder="Password" />
              </div>
              {pickerError && <p className="text-xs mb-2" style={{ color: 'var(--danger, #f87171)' }}>{pickerError}</p>}
              <div className="flex gap-2">
                <BtnPrimary onClick={confirmRenameProfile}>Rename</BtnPrimary>
                <button onClick={() => { setPickerError(''); setPickerMode('unlock'); }} className="text-sm px-3 py-2" style={dimText}>Back</button>
              </div>
            </>
          )}

          {pickerMode === 'delete' && (
            <>
              <div className="text-2xl font-bold font-display mb-1">Delete {pickerTarget}?</div>
              <p className="text-xs mb-4" style={{ color: 'var(--danger, #f87171)' }}>
                This permanently erases everything in this profile on this device — workouts, habits, budget, all of it. There is no undo.
              </p>
              <SecretInput className="w-full text-sm px-3 py-2 focus:outline-none mb-2" style={pwInputStyle}
                value={pickerPassword} onChange={e => setPickerPassword(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') confirmDeleteProfile(); }}
                placeholder="Password" autoFocus />
              {pickerError && <p className="text-xs mb-2" style={{ color: 'var(--danger, #f87171)' }}>{pickerError}</p>}
              <div className="flex gap-2">
                <button onClick={confirmDeleteProfile} className="text-sm font-medium px-3 py-2"
                  style={{ background: 'var(--danger, #f87171)', color: 'var(--bg)' }}>Delete forever</button>
                <button onClick={() => { setPickerError(''); setPickerMode('unlock'); }} className="text-sm px-3 py-2" style={dimText}>Back</button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }
