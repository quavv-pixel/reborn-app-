// The app shell: owns all state + storage, then hands each tab what it needs.
// Tabs live in src/tabs/, shared UI in src/components/, plain helpers in src/lib/.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import TabTip from './components/TabTip.jsx';
import OvrTip from './components/OvrTip.jsx';
import { celebrate as confetti } from './lib/confetti.js';
import { playerBuild } from './lib/build.js';
import { isSavingsLine, paidThisWeek, weekStart } from './lib/money.js';
import { useDebouncedStorage } from './lib/useDebouncedStorage.js';
import { isLegacyHash, loadProfileList, makePassword, pKey, saveProfileList, verifyPassword } from './lib/profiles.js';
import { decryptBackup, encryptBackup, isEncryptedBackup } from './lib/backupCrypto.js';
import { getState as cloudState, verifyAccountPassword } from './sync/cloud.js';
import { daysBetween, defaultTargetDate, fmtDate, fmtMoney, getLast7Days, loadKey, toMoney, todayStr, uid } from './lib/utils.js';
import { DEFAULT_BILLS, DEFAULT_HABITS, DEFAULT_SCHEDULE, DEFAULT_SPLIT, DEFAULT_WEEKLY_PLAN, ALL_EXERCISES, EXERCISES_BY_MUSCLE, cheerFor, getDailyQuote, getExercisesForType, isTimedCardio, muscleForExercise } from './lib/constants.js';
import { armRealPush, backendAvailable, bootstrapToken, syncSchedule } from './push';
import { isNativeApp, WEB_URL } from './platform.js';
import { parseTimeLabel } from './lib/ics.js';
import { dropHabitTicks, mergeRemindersIntoHabits, putBackHabitTicks, scheduleFromHabits } from './lib/habits.js';
import { tabTop, useScreenColours } from './lib/screenColours.js';
import { useDark } from './lib/mode.js';
import { CHALLENGES, challengeProgress, daysShownUp, withWeeklyTarget, goalRunProgress, isBounceTick, isPersonalRecord, isWeekly, lastWorkoutDay, topStreak, weekSummary, weeklyProgress } from './lib/progress.js';
import { crossedMilestone, milestoneKey } from './lib/milestones.js';
import { bounceKey } from './lib/comeback.js';
import { applyCalm, dropProfilePrefs, getPref, moveProfilePrefs, setPref } from './lib/prefs.js';
import { cardLink, playerCardData } from './lib/shareData.js';
import { repairBudget, repairGym, repairNotes, repairRoutine } from './lib/repair.js';
import { findInBook } from './lib/gymBook.js';
import ProfilePicker from './components/ProfilePicker.jsx';
import BackupSheet from './components/BackupSheet.jsx';
import { BottomNav, Header, UndoBar } from './components/ui.jsx';
import { getAnimate, preloadMotion, useTabSlide } from './lib/motion.js';
import { buildBackup, markBackedUp, saveBackupFile } from './lib/backup.js';
import RestTimer, { loadRestSeconds, saveRestSeconds, unlockSound } from './components/RestTimer.jsx';
import { emptyPlan, normalizePlan, setsReps } from './lib/plan.js';
import { statsAppOpen, statsBackupExported, statsHabitTicked, statsWeeklyTargetSet } from './stats.js';
const HomeTab = lazy(() => import('./tabs/HomeTab.jsx'));
const GymTab = lazy(() => import('./tabs/GymTab.jsx'));
const RoutineTab = lazy(() => import('./tabs/RoutineTab.jsx'));
const BuildScreen = lazy(() => import('./components/BuildScreen.jsx'));
const MeScreen = lazy(() => import('./components/MeScreen.jsx'));
const SettingsScreen = lazy(() => import('./components/SettingsScreen.jsx'));
const Guide = lazy(() => import('./components/Guide.jsx'));
const PlanScreen = lazy(() => import('./components/PlanScreen.jsx'));
const BudgetTab = lazy(() => import('./tabs/BudgetTab.jsx'));
const NotesTab = lazy(() => import('./tabs/NotesTab.jsx'));
const Milestone = lazy(() => import('./components/Milestone.jsx'));
const ShareCardSheet = lazy(() => import('./components/ShareCardSheet.jsx'));
const BounceToast = lazy(() => import('./components/BounceToast.jsx'));

// Passwords are checked with the browser's built-in crypto, which only works on https:// (or localhost).
const NO_CRYPTO_MESSAGE = 'Passwords can’t be checked on this connection (it needs https://). Open Trackrise from its https address.';

const TAB_ORDER = ['home', 'gym', 'routine', 'budget', 'notes'];

// "Weekly target hit" confetti fires once per habit per week. Remembered on this
// phone only (a small list of "profile|habit|week" keys, newest 200 kept).
const CHEER_KEY = 'reborn:weekly-cheered';
function weeklyCheered(key) {
  try { return (JSON.parse(localStorage.getItem(CHEER_KEY)) || []).includes(key); } catch { return false; }
}
function markWeeklyCheered(key) {
  try {
    const list = (JSON.parse(localStorage.getItem(CHEER_KEY)) || []).filter(k => k !== key);
    localStorage.setItem(CHEER_KEY, JSON.stringify([...list, key].slice(-200)));
  } catch { /* storage full or blocked: worst case it cheers again */ }
}

applyCalm();

export default function LifeTracker() {
  const [tab, setTab] = useState('home');
  // Motion (the animation helper) loads quietly once the app is idle, so the
  // first screen isn't slowed down. The new tab slides in from its side.
  const mainRef = useRef(null);
  useEffect(() => {
    const go = () => preloadMotion();
    if (window.requestIdleCallback) { const id = window.requestIdleCallback(go, { timeout: 2000 }); return () => window.cancelIdleCallback(id); }
    const t = setTimeout(go, 800); return () => clearTimeout(t);
  }, []);
  useTabSlide(mainRef, tab, TAB_ORDER);
  // Android's back button (store app): close the open screen, then go to Home,
  // then leave. The ref always holds the latest version of the decision.
  const goBack = useRef(null);
  useEffect(() => {
    if (!isNativeApp) return undefined;
    let off = () => {}, gone = false;
    import('./native/back.js').then(m => {
      if (gone) return;
      const onBack = () => { if (!m.closeTopDialog() && !goBack.current()) m.leaveApp(); };
      window.addEventListener(m.BACK_EVENT, onBack);
      off = () => window.removeEventListener(m.BACK_EVENT, onBack);
      m.listenForBack();
    }).catch(() => {});
    return () => { gone = true; off(); };
  }, []);
  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState('noir');
  const writeDebounced = useDebouncedStorage(500);

  // Profile switcher with a password gate. See the verifyPassword comment
  // above for exactly what this does and doesn't protect against.
  const [profile, setProfile] = useState(null);
  const top = tabTop(tab, useDark());
  useScreenColours(profile && top ? tab : null, top);   // Home sets its own, by look
  const [profileList, setProfileList] = useState([]);
  const [profileListLoading, setProfileListLoading] = useState(true);
  const [newProfileName, setNewProfileName] = useState('');
  const [firstPicks, setFirstPicks] = useState([]); // habits a brand-new person tapped before making a profile
  const [pickerMode, setPickerMode] = useState('list'); // list | new | unlock | rename | delete | export | import
  const [showBackup, setShowBackup] = useState(false); // the Back up box from the round-letter menu
  const [pickerTarget, setPickerTarget] = useState(null); // profile name being unlocked
  const importFileRef = useRef(null);
  // The scrolling middle of the app; a new tab opens at its top.
  const scrollRef = useRef(null);
  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = 0; }, [tab]);
  // Anonymous usage counts (does nothing unless the owner set a stats key).
  useEffect(() => { statsAppOpen(todayStr()); }, []);
  const [pickerPassword, setPickerPassword] = useState('');
  const [pickerPassword2, setPickerPassword2] = useState('');
  const [pickerError, setPickerError] = useState('');
  const [pendingImport, setPendingImport] = useState(null); // a locked backup waiting for its password

  // Theme for the "Who's this?" screen, before any profile is open. Lives at
  // the device level (not per-profile, since no profile is picked yet) and
  // doubles as the starting theme for a brand-new profile — so switching it
  // here carries straight through once you're logged in, instead of always
  // resetting to Noir.
  const [pickerTheme, setPickerThemeState] = useState('noir');
  function setPickerTheme(key) {
    setPickerThemeState(key);
    writeDebounced('device:theme', key);
  }

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [list, deviceTheme, lastProfile] = await Promise.all([
        loadProfileList(),
        loadKey('device:theme', 'noir'),
        loadKey('device:last-profile', ''),
      ]);
      if (mounted) {
        setProfileList(list);
        setProfileListLoading(false);
        setPickerThemeState(deviceTheme);
        // Stay signed in: reopen the profile that was open last time on THIS
        // device, instead of asking for the password on every app launch.
        // Tapping "Switch profile" clears this and brings the gate back.
        if (lastProfile && list.some(p => p.name === lastProfile)) {
          setProfile(lastProfile);
        }
      }
    })();
    return () => { mounted = false; };
  }, []);


  function openUnlock(name) {
    setPickerTarget(name);
    setPickerPassword('');
    setPickerError('');
    setPickerMode('unlock');
  }
  // Forgotten-password support: a profile opened (password proven) while
  // signed in is stamped with that account's id. Later, that same account —
  // after re-entering its account password — may set a new profile password.
  // Someone who only creates their OWN account on this phone can't reset
  // your profiles, because they aren't stamped with their id.
  function linkToAccount(name) {
    const user = cloudState().user;
    if (!user) return;
    setProfileList(list => {
      const entry = list.find(p => p.name === name);
      if (!entry || entry.owner === user.id) return list;
      const next = list.map(p => (p.name === name ? { ...p, owner: user.id } : p));
      saveProfileList(next);
      return next;
    });
  }
  async function confirmResetProfilePassword(accountPassword) {
    const entry = profileList.find(p => p.name === pickerTarget);
    if (!entry) return;
    const user = cloudState().user;
    if (!user) { setPickerError('Sign in to your account first (on the previous screen), then try again.'); return; }
    if (entry.owner !== user.id) {
      setPickerError('This profile isn\'t linked to the account you\'re signed in with, so its password can\'t be reset from here. (A profile gets linked the first time you open it while signed in.)');
      return;
    }
    if (!pickerPassword) { setPickerError('Choose a new profile password.'); return; }
    if (pickerPassword !== pickerPassword2) { setPickerError('New passwords don\'t match.'); return; }
    if (!(await verifyAccountPassword(accountPassword))) { setPickerError('That account password is wrong.'); return; }
    const made = await makePassword(pickerPassword);
    if (made === null) { setPickerError(NO_CRYPTO_MESSAGE); return; } // same rule as New profile
    const next = profileList.map(p => (p.name === entry.name ? { ...p, ...made } : p));
    setProfileList(next);
    saveProfileList(next);
    setPickerError('');
    setProfile(entry.name);
    window.storage.set('device:last-profile', JSON.stringify(entry.name)).catch(() => {});
  }
  async function confirmUnlock() {
    const entry = profileList.find(p => p.name === pickerTarget);
    if (!entry) return;
    const v = await verifyPassword(entry, pickerPassword); // an empty stored hash never matches
    if (v === null) { setPickerError(NO_CRYPTO_MESSAGE); return; }
    if (v.ok) {
      if (v.upgrade) await upgradePassword(entry.name, pickerPassword);
      linkToAccount(entry.name);
      setProfile(entry.name);
      window.storage.set('device:last-profile', JSON.stringify(entry.name)).catch(() => {});
    } else {
      setPickerError('Wrong password.');
    }
  }
  async function confirmNewProfile() {
    const trimmed = newProfileName.trim();
    if (!trimmed) { setPickerError('Enter a name.'); return; }
    if (trimmed.includes(':')) { setPickerError('Names can’t contain “:”.'); return; }
    if (profileList.some(p => p.name === trimmed)) { setPickerError('That name is taken — pick another or unlock it instead.'); return; }
    if (!pickerPassword) { setPickerError('Set a password.'); return; }
    if (pickerPassword !== pickerPassword2) { setPickerError('Passwords don\'t match.'); return; }
    const made = await makePassword(pickerPassword);
    // No hash means the browser can't do passwords here (plain http://). Saving a profile with
    // an empty hash would let ANY password open it, so refuse instead.
    if (made === null) { setPickerError(NO_CRYPTO_MESSAGE); return; }
    const owner = cloudState().user && cloudState().user.id;
    const entry = owner ? { name: trimmed, ...made, owner } : { name: trimmed, ...made };
    const next = [...profileList, entry];
    if (firstPicks.length) {
      const habits = firstPicks.map(p => ({ id: uid(), name: p.name, category: p.category }));
      await window.storage.set(pKey(trimmed, 'routine-data'), JSON.stringify({ habits, logs: {}, schedule: [], moodLog: {} }));
      setFirstPicks([]);
    }
    setProfileList(next);
    saveProfileList(next);
    setProfile(trimmed);
    window.storage.set('device:last-profile', JSON.stringify(trimmed)).catch(() => {});
  }

  // Both rename and delete are gated on the profile's own password — knowing
  // a name on the list must never be enough to take over or destroy it.
  async function passwordMatches(entry, password) {
    const v = await verifyPassword(entry, password);
    return !!v && v.ok;
  }
  // Older profiles used a fast one-round hash. Once the right password is
  // typed, swap it for the slow PBKDF2 one (same password, new salt).
  async function upgradePassword(name, password) {
    const made = await makePassword(password);
    if (made === null) return;
    setProfileList(list => {
      const next = list.map(p => (p.name === name ? { ...p, ...made } : p));
      saveProfileList(next);
      return next;
    });
  }
  // Rename, new password and delete work from the "Who's this?" screen and from
  // Settings. Each returns what went wrong in plain words, or '' when it worked.
  async function renameProfile(name, newName, password) {
    const entry = profileList.find(p => p.name === name), trimmed = newName.trim();
    if (!entry) return 'That profile isn’t here any more.';
    if (!trimmed) return 'Enter a new name.';
    // Storage keys look like p:<name>:<key>, so a ":" in a name could make one
    // profile's delete or rename touch another profile's data.
    if (trimmed.includes(':')) return 'Names can’t contain “:”.';
    if (trimmed !== name && profileList.some(p => p.name === trimmed)) return 'That name is taken.';
    if (!(await passwordMatches(entry, password))) return 'Wrong password.';
    if (trimmed === name) return '';
    await writeDebounced.flush();
    // Move every stored key from the old namespace to the new one, raw, so
    // the data survives the rename byte-for-byte.
    const oldPrefix = `p:${name}:`;
    const { keys } = await window.storage.list(oldPrefix);
    for (const k of keys) {
      const item = await window.storage.get(k);
      if (item && item.value !== undefined && item.value !== null) {
        await window.storage.set(`p:${trimmed}:${k.slice(oldPrefix.length)}`, item.value);
      }
      await window.storage.delete(k);
    }
    moveProfilePrefs(name, trimmed);
    const next = profileList.map(p => (p.name === name ? { ...p, name: trimmed } : p));
    setProfileList(next);
    await saveProfileList(next);
    if (profile === name) {
      await window.storage.set('device:last-profile', JSON.stringify(trimmed));
      setProfile(trimmed);
      celebrate(`Nice to meet you, ${trimmed.split(' ')[0]}.`);
    }
    return '';
  }
  async function changePassword(name, password, newPassword) {
    const entry = profileList.find(p => p.name === name);
    if (!entry) return 'That profile isn’t here any more.';
    if (!(await passwordMatches(entry, password))) return 'Wrong password.';
    const made = newPassword ? await makePassword(newPassword) : null;
    if (made === null) return newPassword ? NO_CRYPTO_MESSAGE : 'Type a new password.';
    const next = profileList.map(p => (p.name === name ? { ...p, ...made } : p));
    setProfileList(next);
    await saveProfileList(next);
    return '';
  }
  async function deleteProfile(name, password) {
    const entry = profileList.find(p => p.name === name);
    if (!entry) return 'That profile isn’t here any more.';
    if (!(await passwordMatches(entry, password))) return 'Wrong password.';
    await writeDebounced.flush();   // nothing may be written back after the delete
    const { keys } = await window.storage.list(`p:${name}:`);
    for (const k of keys) await window.storage.delete(k);
    dropProfilePrefs(name);
    const next = profileList.filter(p => p.name !== name);
    setProfileList(next);
    await saveProfileList(next);
    window.storage.delete('device:last-profile').catch(() => {});
    return '';
  }
  async function confirmRenameProfile() {
    const problem = await renameProfile(pickerTarget, newProfileName, pickerPassword);
    setPickerError(problem);
    if (!problem) setPickerMode('list');
  }
  async function confirmDeleteProfile() {
    const problem = await deleteProfile(pickerTarget, pickerPassword);
    setPickerError(problem);
    if (!problem) setPickerMode('list');
  }

  // Backup / transfer. Browser storage is per-website, so a profile created on
  // one URL doesn't exist on another — and iOS can evict rarely-used sites'
  // storage entirely. Export writes the profile (including its password hash,
  // so the same password keeps guarding it) to a file; import re-creates it on
  // any device or URL. Export is password-gated like rename/delete.
  async function confirmExportProfile() {
    const entry = profileList.find(p => p.name === pickerTarget);
    if (!entry) return;
    if (!(await passwordMatches(entry, pickerPassword))) { setPickerError('Wrong password.'); return; }
    try {
      if (await saveBackupFile(await encryptBackup(await buildBackup(entry), pickerPassword))) { markBackedUp(entry.name); statsBackupExported(todayStr()); }
    } catch { setPickerError('Could not save the backup. Please try again.'); return; }
    setPickerMode('list');
    setPickerError('');
  }
  // "Back up now" on Home: the file is locked with the profile password, so
  // it's asked for again here. Returns 'wrong-password' if it doesn't match.
  async function backupNow(password) {
    const entry = profileList.find(p => p.name === profile);
    if (!entry) return false;
    if (!(await passwordMatches(entry, password))) return 'wrong-password';
    let ok = false;
    try { ok = await saveBackupFile(await encryptBackup(await buildBackup(entry), password)); }
    catch { celebrate('Could not save the backup. Please try again.'); }
    if (ok) { markBackedUp(entry.name); statsBackupExported(todayStr()); celebrate('✅ Backup saved. Keep the file somewhere safe.'); }
    return ok;
  }
  // Step 1: read the file. A locked backup asks for its password first
  // (pickerMode 'import'); an older plain backup imports straight away.
  async function handleImportFile(file) {
    let parsed;
    try { parsed = JSON.parse(await file.text()); } catch { setPickerError('Could not read that file.'); return; }
    if (isEncryptedBackup(parsed)) {
      const name = typeof parsed.name === 'string' ? parsed.name.trim() : '';
      if (name && profileList.some(p => p.name === name)) {
        setPickerError(`A profile named "${name}" already exists here — rename or delete it first, then import again.`);
        return;
      }
      setPendingImport(parsed);
      setPickerTarget(name || 'backup');
      setPickerPassword('');
      setPickerError('');
      setPickerMode('import');
      return;
    }
    await importBackup(parsed, null);
  }
  // Step 2 for a locked backup: unlock it with the password, then import.
  async function confirmImportLocked() {
    if (!pendingImport) { setPickerMode('list'); return; }
    let plain;
    try {
      plain = await decryptBackup(pendingImport, pickerPassword);
    } catch (e) {
      setPickerError(e && e.code === 'wrong-password' ? 'Wrong password (use the password of the profile that made this backup).' : 'That file is not a Trackrise profile backup.');
      return;
    }
    if (await importBackup(plain, pickerPassword)) { setPendingImport(null); setPickerMode('list'); }
  }
  async function importBackup(parsed, password) {
    try {
      if (!parsed || parsed.format !== 'reborn-profile-v1' || typeof parsed.name !== 'string'
        || typeof parsed.salt !== 'string' || typeof parsed.data !== 'object' || parsed.data === null) {
        setPickerError('That file is not a Trackrise profile backup.');
        return;
      }
      const name = parsed.name.trim();
      if (!name) { setPickerError('The backup has no profile name.'); return; }
      // Same rule as New profile: a ":" would let this profile's keys collide with another profile's.
      if (name.includes(':')) { setPickerError('That backup\'s profile name has a “:” in it, which isn\'t allowed.'); return; }
      if (profileList.some(p => p.name === name)) {
        setPickerError(`A profile named "${name}" already exists here — rename or delete it first, then import again.`);
        return;
      }
      let entry = { name, passHash: typeof parsed.passHash === 'string' ? parsed.passHash : null, salt: parsed.salt };
      // Unlocked with the right password and it's an older hash: upgrade it now.
      if (password && isLegacyHash(entry.passHash)) {
        const v = await verifyPassword(entry, password);
        const made = v && v.ok ? await makePassword(password) : null;
        if (made) entry = { ...entry, ...made };
      }
      for (const [k, v] of Object.entries(parsed.data)) {
        if (typeof v === 'string') await window.storage.set(`p:${name}:${k}`, v);
      }
      const next = [...profileList, entry];
      setProfileList(next);
      saveProfileList(next);
      setPickerError('');
      return true;
    } catch (e) {
      setPickerError('Could not read that file.');
      return false;
    }
  }

  const [gym, setGymState] = useState({ workouts: [], split: DEFAULT_SPLIT });
  const [routine, setRoutineState] = useState({ habits: DEFAULT_HABITS, logs: {}, schedule: DEFAULT_SCHEDULE });
  const [budget, setBudgetState] = useState({
    transactions: [],
    monthlyBudget: 0,
    weeklyIncome: 0,
    weeklyPlan: DEFAULT_WEEKLY_PLAN,
    bills: DEFAULT_BILLS,
    billPayments: {},
    goal: { name: 'Savings', target: 1000, saved: 0, targetDate: defaultTargetDate() },
  });

  const [notesData, setNotesState] = useState({ notes: [] });
  const [noteText, setNoteText] = useState('');
  const [noteTag, setNoteTag] = useState('General');


  // Cheer-up toast shown for 5s after logging today's vibe.
  const [cheer, setCheer] = useState(null);
  const [showBuild, setShowBuild] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showMe, setShowMe] = useState(false);   // the Me page behind the round letter
  // Beginner guide: which one-time tips this profile has hidden, whether it
  // has seen the welcome tour, and which guide view is open ('tour' | 'help').
  const [guideSeen, setGuideSeen] = useState({ tour: true, tips: {}, ovr: true });
  const [ovrTipDue, setOvrTipDue] = useState(false);
  const [showGuide, setShowGuide] = useState(null);
  // "My plan" (weekly targets, workouts, meals, groceries): lib/plan.js.
  const [showPlan, setShowPlan] = useState(false);
  const [plan, setPlanState] = useState(() => emptyPlan());
  const cheerTimer = useRef(null);
  useEffect(() => () => { if (cheerTimer.current) clearTimeout(cheerTimer.current); }, []);

  const [gExercise, setGExercise] = useState('');
  const [gMuscle, setGMuscle] = useState('');
  const [gSets, setGSets] = useState('3');
  const [gReps, setGReps] = useState('8');
  const [gWeight, setGWeight] = useState('');
  const [gMinutes, setGMinutes] = useState('');
  const [gMiles, setGMiles] = useState('');
  const [gDate, setGDate] = useState(todayStr());
  // When the app stays open past midnight (or comes back from the background on
  // a new day), re-render so "today" is the new day, and move the Gym log date
  // along if it was still on the old today.
  const [, setDayKey] = useState(todayStr());
  const dayRef = useRef(todayStr());
  useEffect(() => {
    const check = () => {
      const now = todayStr();
      if (now === dayRef.current) return;
      const prev = dayRef.current;
      dayRef.current = now;
      setGDate(g => (g === prev ? now : g));
      setDayKey(now);
    };
    const id = setInterval(check, 30000);
    const onVis = () => { if (!document.hidden) check(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', check);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('focus', check); window.removeEventListener('pageshow', check); };
  }, []);

  // ---- schedule reminders (browser notifications) ------------------------
  // Foreground notifications always work via the plain Notification API
  // below, but that only fires while this tab is open. If a self-hosted
  // backend (server/) is reachable at this origin — meaning the app was
  // opened via its printed http://host:port/?token=... link — real push
  // takes over instead: a service worker + Web Push that the OS can deliver
  // even with the app fully closed. See push.js and the self-hosted-pwa-
  // toolkit skill for how that's wired.
  // In the App Store / Google Play app the phone itself shows reminders
  // (native/reminders.js), even with Trackrise closed.
  const [notifsEnabled, setNotifsEnabled] = useState(
    !isNativeApp && typeof Notification !== 'undefined' && Notification.permission === 'granted' && getPref('webReminders')
  );
  const nativeReminders = () => import('./native/reminders.js');
  useEffect(() => {
    if (!isNativeApp) return;
    nativeReminders().then(m => m.nativeRemindersOn()).then(setNotifsEnabled).catch(() => {});
  }, []);
  useEffect(() => {
    if (!isNativeApp || !profile) return;
    nativeReminders().then(m => (notifsEnabled ? m.syncNativeReminders(routine.schedule) : m.syncNativeReminders([]))).catch(() => {});
  }, [notifsEnabled, profile, routine.schedule]);
  const [pushCapable, setPushCapable] = useState(false); // a backend token was found and answered
  const [realPushArmed, setRealPushArmed] = useState(false);
  const firedRef = useRef({}); // { "blockId:date:HH:MM": true } so each block fires once per day
  const splitStripRef = useRef(null); // the Gym tab's horizontal day-selector strip
  useEffect(() => {
    if (tab !== 'gym' || !splitStripRef.current) return;
    const todayIdx = (new Date(todayStr() + 'T00:00:00').getDay() + 6) % 7;
    const el = splitStripRef.current.children[todayIdx];
    if (el) el.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [tab]);

  useEffect(() => {
    bootstrapToken();
    backendAvailable().then(setPushCapable);
  }, []);

  useEffect(() => {
    if (!notifsEnabled || !pushCapable) { setRealPushArmed(false); return; }
    let cancelled = false;
    armRealPush().then((ok) => { if (!cancelled) setRealPushArmed(ok); });
    return () => { cancelled = true; };
  }, [notifsEnabled, pushCapable]);

  useEffect(() => {
    if (!realPushArmed) return;
    const rows = (routine.schedule || [])
      .map((s) => {
        const p = parseTimeLabel(s.time);
        return p ? { id: s.id, time: `${String(p.h).padStart(2, '0')}:${String(p.min).padStart(2, '0')}`, label: s.label } : null;
      })
      .filter(Boolean);
    syncSchedule(rows);
  }, [realPushArmed, routine.schedule]);

  async function toggleNotifications() {
    const say = on => celebrate(on ? '🔔 Reminders on. We’ll nudge you at the times you set.' : '🔕 Reminders off.');
    const blocked = '🔕 Notifications are blocked. Turn them on for Trackrise in your phone settings.';
    if (isNativeApp) {
      const m = await nativeReminders();
      const on = await m.toggleNativeReminders(notifsEnabled);
      setNotifsEnabled(on);
      say(on);
      return;
    }
    if (typeof Notification === 'undefined') { celebrate('🔕 This browser can’t show reminders. Try adding Trackrise to your Home Screen.'); return; }
    if (Notification.permission === 'granted') {
      setNotifsEnabled(!notifsEnabled); // toggle app-level on/off; browser permission stays granted
      setPref('webReminders', !notifsEnabled);   // or they'd switch themselves back on next time
      say(!notifsEnabled);
      return;
    }
    if (Notification.permission === 'denied') { celebrate(blocked); return; }
    const perm = await Notification.requestPermission();
    setNotifsEnabled(perm === 'granted');
    if (perm === 'granted') setPref('webReminders', true);
    if (perm === 'granted') say(true); else celebrate(blocked);
  }

  useEffect(() => {
    // Real push already covers this when armed — firing both would double up.
    if (isNativeApp || !notifsEnabled || !profile || realPushArmed) return;
    const interval = setInterval(() => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const dateKey = todayStr();
      (routine.schedule || []).forEach(block => {
        const parsed = parseTimeLabel(block.time);
        if (!parsed) return;
        const bh = String(parsed.h).padStart(2, '0');
        const bm = String(parsed.min).padStart(2, '0');
        if (bh === hh && bm === mm) {
          const key = `${block.id}:${dateKey}:${bh}:${bm}`;
          if (firedRef.current[key]) return;
          firedRef.current[key] = true;
          try {
            new Notification('Trackrise', { body: `${block.time} — ${block.label}` });
          } catch (e) { /* notification blocked or unsupported — fail quietly */ }
        }
      });
    }, 20000); // check every 20s; fires within the target minute
    return () => clearInterval(interval);
  }, [notifsEnabled, profile, routine.schedule, realPushArmed]);

  useEffect(() => {
    if (loading || gExercise) return;
    const idx = (new Date(todayStr() + 'T00:00:00').getDay() + 6) % 7;
    const todaysType = gym.split[idx] ? gym.split[idx].type : '';
    const options = getExercisesForType(todaysType);
    if (options.length) setGExercise(options[0]);
  }, [loading, gym.split]);

  // Tapping a muscle-group tag narrows the Exercise list to that muscle and
  // picks its first exercise (unless the current one already fits). Tapping
  // the same tag again clears it and shows every exercise.
  function selectMuscle(mg) {
    if (gMuscle === mg) { setGMuscle(''); return; }
    setGMuscle(mg);
    const list = EXERCISES_BY_MUSCLE[mg] || [];
    if (list.length && !list.includes(gExercise)) fillExercise(list[0]);
  }
  // Choosing an exercise directly fills in its muscle tag when none is set,
  // or switches the tag if the exercise belongs to a different muscle.
  function handleExerciseChange(name) {
    fillExercise(name);
    if (!gMuscle || !(EXERCISES_BY_MUSCLE[gMuscle] || []).includes(name)) setGMuscle(muscleForExercise(name));
  }
  // "Log this exercise" in the Gym book. Uses Trackrise's own spelling when the
  // exercise is already in its list (so history and bests stay together),
  // tags it with the book's muscle group, and scrolls up to "Log a set".
  function logFromBook(entry) {
    const own = ALL_EXERCISES.find(n => findInBook([entry], n));
    const name = own || entry.name;
    fillExercise(name);
    setGMuscle(muscleForExercise(name) || entry.group || '');
    const el = document.getElementById('log-a-set');
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  // Selects an exercise and fills sets/reps/weight from your last log of it.
  function fillExercise(name) {
    setGExercise(name);
    const priorLogs = gym.workouts.filter(w => w.exercise.toLowerCase() === name.toLowerCase());
    if (priorLogs.length) {
      const mostRecent = priorLogs[0]; // workouts are unshifted newest-first
      setGSets(mostRecent.sets || '3');
      setGReps(mostRecent.reps || '8');
      setGWeight(mostRecent.weight || '');
      setGMinutes(mostRecent.minutes || ''); setGMiles(mostRecent.miles || '');
    } else {
      setGSets('3'); setGReps('8'); setGWeight(''); setGMinutes(''); setGMiles('');
    }
  }

  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitCategory, setNewHabitCategory] = useState('personal');
  const [newHabitTime, setNewHabitTime] = useState(''); // optional reminder time, "HH:MM"
  const [newHabitTarget, setNewHabitTarget] = useState(0); // 0 = every day, 1–6 = times a week

  const [billName, setBillName] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [planCategory, setPlanCategory] = useState('');
  const [planAmount, setPlanAmount] = useState('');
  const [logConfirmed, setLogConfirmed] = useState(false);
  const [addSavingsAmount, setAddSavingsAmount] = useState('');
  const [editingBillId, setEditingBillId] = useState(null);
  const [editBillName, setEditBillName] = useState('');
  const [editBillAmount, setEditBillAmount] = useState('');

  // Half-typed text belongs to the person who typed it: wipe it when the profile is switched,
  // so one profile's unsaved note can't show up (or get saved) in the next profile.
  function clearDrafts() {
    setNoteText(''); setNoteTag('General');
    setNewHabitName(''); setNewHabitTime(''); setNewHabitTarget(0);
    setBillName(''); setBillAmount(''); setPlanCategory(''); setPlanAmount(''); setAddSavingsAmount('');
    setEditingBillId(null); setCheer(null);
  }
  function startEditBill(b) {
    setEditingBillId(b.id);
    setEditBillName(b.name);
    setEditBillAmount(String(b.amount));
  }
  function saveEditBill() {
    if (!editBillName.trim()) { setEditingBillId(null); return; }
    editBill(editingBillId, editBillName.trim(), editBillAmount);
    setEditingBillId(null);
  }

  useEffect(() => {
    if (!profile) return;
    let mounted = true;
    setLoading(true);
    (async () => {
      let [g, r, b, th, n, gd] = await Promise.all([
        loadKey(pKey(profile, 'gym-data'), { workouts: [], split: DEFAULT_SPLIT }),
        loadKey(pKey(profile, 'routine-data'), { habits: DEFAULT_HABITS, logs: {}, schedule: DEFAULT_SCHEDULE, moodLog: {} }),
        loadKey(pKey(profile, 'budget-data'), {
          transactions: [],
          monthlyBudget: 0,
          weeklyIncome: 0,
          weeklyPlan: DEFAULT_WEEKLY_PLAN,
          bills: DEFAULT_BILLS,
          billPayments: {},
          goal: { name: 'Savings', target: 1000, saved: 0, targetDate: defaultTargetDate(), debtAmount: 0, debtCleared: false, weeklySavingsAmount: 0 },
        }),
        // A brand-new profile has no saved theme yet — start it on whatever
        // was showing on the "Who's this?" screen rather than always Noir.
        loadKey(pKey(profile, 'theme'), pickerTheme),
        loadKey(pKey(profile, 'notes-data'), { notes: [] }),
        loadKey(pKey(profile, 'guide'), null),
      ]);
      loadKey(pKey(profile, 'plan-data'), null).then(pl => { if (mounted) setPlanState(normalizePlan(pl)); });
      g = repairGym(g); r = repairRoutine(r); b = repairBudget(b); n = repairNotes(n);
      gd = gd && typeof gd === 'object' ? { ...gd, tips: gd.tips && typeof gd.tips === 'object' ? gd.tips : {} } : null;

      if (!g.split) g.split = DEFAULT_SPLIT;
      if (!g.favorites) g.favorites = [];
      if (!r.schedule) r.schedule = DEFAULT_SCHEDULE;
      r = mergeRemindersIntoHabits(r);
      if (!r.skips) r.skips = {};
      if (!r.restDays) r.restDays = [];
      if (r.challenge === undefined) r.challenge = null;
      if (!r.runs) r.runs = [];
      if (!r.habits || r.habits.length === 0) r.habits = DEFAULT_HABITS;
      if (!r.moodLog) r.moodLog = {};
      if (!b.weeklyPlan) b.weeklyPlan = DEFAULT_WEEKLY_PLAN;
      b.weeklyPlan = b.weeklyPlan.map(p => (p.done === undefined ? { ...p, done: false } : p));
      if (b.weeklyIncome === undefined) b.weeklyIncome = 0;
      if (!b.bills) b.bills = DEFAULT_BILLS;
      if (!b.billPayments) b.billPayments = {};
      if (!b.goal) b.goal = { name: 'Savings', target: 1000, saved: 0, targetDate: defaultTargetDate(), debtAmount: 0, debtCleared: false };
      if (b.goal.debtAmount === undefined) b.goal.debtAmount = 0;
      if (b.goal.debtCleared === undefined) b.goal.debtCleared = false;
      if (b.goal.debtWeeklyPayment === undefined) b.goal.debtWeeklyPayment = 0;
      if (b.goal.debtStartDate === undefined) b.goal.debtStartDate = todayStr();
      if (b.goal.weeklySavingsAmount === undefined) b.goal.weeklySavingsAmount = 0;
      // Every savings deposit gets an id so a single one can be undone.
      b.goal.history = (b.goal.history || []).map(e => (e.id ? e : { ...e, id: uid() }));
      // One-time seed only, not ongoing sync: if an existing weekly-plan line
      // already looks like savings (e.g. the default "Car savings" line),
      // use its amount as a starting point for the projection field below so
      // it isn't blank on first load. After this, the two are independent —
      // editing one never touches the other.
      if (!b.goal.weeklySavingsAmount) {
        const nameLower = (b.goal.name || '').toLowerCase();
        const existingSavingsLine = (b.weeklyPlan || []).find(p => {
          const c = (p.category || '').toLowerCase();
          return c.includes('saving') || (nameLower && c.includes(nameLower));
        });
        if (existingSavingsLine) b.goal.weeklySavingsAmount = Number(existingSavingsLine.amount) || 0;
      }

      if (mounted) {
        setGymState(g);
        setRoutineState(r);
        setBudgetState(b);
        setNotesState(n);
        setThemeState(th);
        // First time this profile opens the app with nothing logged yet:
        // show the welcome tour. Profiles that already have data skip it
        // (it's one tap away under ?), but still get each tab's tip once.
        const fresh = !g.workouts.length && !n.notes.length && !(b.goal.history || []).length
          && !Object.keys(r.logs || {}).length && !(r.habits || []).length;
        const seen = gd && typeof gd === 'object' ? { tour: !!gd.tour, tips: gd.tips || {}, ovr: !!gd.ovr } : { tour: !fresh, tips: {} };
        setGuideSeen(seen);
        setShowGuide(seen.tour ? null : 'tour');
        setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [profile]);

  function updateGuideSeen(next) {
    setGuideSeen(next);
    writeDebounced(pKey(profile, 'guide'), next);
  }
  const finishTour = () => updateGuideSeen({ ...guideSeen, tour: true });
  const hideTip = t => updateGuideSeen({ ...guideSeen, tips: { ...guideSeen.tips, [t]: true } });

  function setTheme(key) {
    setThemeState(key);
    writeDebounced(pKey(profile, 'theme'), key);
  }
  function updateGym(next) {
    setGymState(next);
    writeDebounced(pKey(profile, 'gym-data'), next);
  }
  function updateRoutine(next) {
    setRoutineState(next);
    writeDebounced(pKey(profile, 'routine-data'), next);
  }
  function updatePlan(next) {
    setPlanState(next);
    writeDebounced(pKey(profile, 'plan-data'), next);
  }
  // "Log" next to an exercise in the plan: open Gym with it filled in, using
  // Trackrise's own spelling when it knows the exercise ("Bench" -> "Bench Press").
  function logFromPlan(item) {
    const low = item.name.toLowerCase();
    const name = ALL_EXERCISES.find(n => n.toLowerCase() === low)
      || ALL_EXERCISES.find(n => n.toLowerCase().startsWith(low + ' '))
      || item.name;
    fillExercise(name);
    setGMuscle(muscleForExercise(name) || '');
    const sr = setsReps(item.detail);
    if (sr) { setGSets(sr.sets); setGReps(sr.reps); }
    setShowPlan(false);
    setTab('gym');
    setTimeout(() => { const el = document.getElementById('log-a-set'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' }); }, 300);
  }
  function updateNotes(next) {
    setNotesState(next);
    writeDebounced(pKey(profile, 'notes-data'), next);
  }
  function addNote() {
    const text = noteText.trim();
    if (!text) return;
    updateNotes({ ...notesData, notes: [{ id: uid(), text, tag: noteTag, pinned: false, createdAt: todayStr() }, ...notesData.notes] });
    setNoteText('');
  }
  function deleteNote(id) {
    updateNotes({ ...notesData, notes: notesData.notes.filter(nt => nt.id !== id) });
  }
  function togglePinNote(id) {
    updateNotes({ ...notesData, notes: notesData.notes.map(nt => nt.id === id ? { ...nt, pinned: !nt.pinned } : nt) });
  }
  // Change a note's text and/or tag (the Edit form on a note).
  function updateNote(id, fields) {
    updateNotes({ ...notesData, notes: notesData.notes.map(nt => (nt.id === id ? { ...nt, ...fields } : nt)) });
  }
  // Undo a delete: put the note back where it was.
  function restoreNote(note, index) {
    if (notesData.notes.some(n => n.id === note.id)) return;
    const notes = [...notesData.notes];
    notes.splice(Math.max(0, Math.min(index, notes.length)), 0, note);
    updateNotes({ ...notesData, notes });
  }


  // Budget changes made on the Budget tab can be undone for a few seconds.
  // `undo` = { label: what the bar says, key: which edit it is }. Repeated
  // edits with the same key (typing "250" into one box) count as ONE change,
  // so Undo goes back to before you started typing, not just one keystroke.
  // A change without `undo` (e.g. a money goal run adding savings from the
  // Routine tab) clears any pending Undo, so Undo can never roll that back.
  // Gym rest timer: starts after each lift you add for today.
  const [restSeconds, setRestSeconds] = useState(loadRestSeconds); // 0 = off
  const [rest, setRest] = useState(null); // { end, length }
  const stopRest = useCallback(() => setRest(null), []);
  function pickRestLength(secs) {
    setRestSeconds(secs); saveRestSeconds(secs);
    setRest(r => (secs && r ? { end: Date.now() + secs * 1000, length: secs } : null));
  }
  function adjustRest(delta) {
    setRest(r => {
      if (!r) return r;
      const end = Math.max(Date.now() + 1000, r.end + delta * 1000);
      return { end, length: Math.max(r.length, Math.ceil((end - Date.now()) / 1000)) };
    });
  }
  const [budgetUndo, setBudgetUndo] = useState(null); // { label, key, before }
  const budgetUndoTimer = useRef(null);
  useEffect(() => () => clearTimeout(budgetUndoTimer.current), []);
  function updateBudget(next, undo) {
    clearTimeout(budgetUndoTimer.current);
    if (undo) {
      setBudgetUndo(u => ({ label: undo.label, key: undo.key, before: u && u.key === undo.key ? u.before : budget }));
      budgetUndoTimer.current = setTimeout(() => setBudgetUndo(null), 6000);
    } else {
      setBudgetUndo(null);
    }
    setBudgetState(next);
    writeDebounced(pKey(profile, 'budget-data'), next);
  }
  function undoBudget() {
    if (!budgetUndo) return;
    clearTimeout(budgetUndoTimer.current);
    setBudgetState(budgetUndo.before);
    writeDebounced(pKey(profile, 'budget-data'), budgetUndo.before);
    setBudgetUndo(null);
  }

  function addWorkout(w) {
    updateGym({ ...gym, workouts: [{ id: uid(), ...w }, ...gym.workouts] });
  }
  function deleteWorkout(id) {
    updateGym({ ...gym, workouts: gym.workouts.filter(w => w.id !== id) });
  }
  function celebrate(text) {
    setCheer(text);
    if (cheerTimer.current) clearTimeout(cheerTimer.current);
    cheerTimer.current = setTimeout(() => setCheer(null), 5000);
  }
  function handleAddWorkout() {
    if (!gExercise.trim()) return;
    if (isTimedCardio(gExercise.trim(), gMuscle)) { // same rule as the Log a set card
      if (!(parseFloat(gMinutes) > 0)) return;
      const longest = Math.max(0, ...gym.workouts.filter(w => w.exercise.toLowerCase() === gExercise.trim().toLowerCase()).map(w => parseFloat(w.minutes) || 0));
      if (longest > 0 && parseFloat(gMinutes) > longest) celebrate(`🔥 Longest ${gExercise.trim()} yet: ${gMinutes} min!`);
      addWorkout({ date: gDate, exercise: gExercise.trim(), muscle: gMuscle || 'Cardio', minutes: gMinutes, miles: gMiles, sets: '', reps: '', weight: '' });
      return;
    }
    if (isPersonalRecord(gym.workouts, gExercise.trim(), gWeight)) { confetti({ count: 50 }); celebrate(`🏆 New personal record: ${gExercise.trim()} ${gWeight} lb!`); }
    addWorkout({ date: gDate, exercise: gExercise.trim(), muscle: gMuscle, sets: gSets, reps: gReps, weight: gWeight });
    if (restSeconds && gDate === todayStr()) {
      unlockSound(); // must happen during the tap, or iPhones block the beep later
      setRest({ end: Date.now() + restSeconds * 1000, length: restSeconds });
    }
    // Deliberately not clearing exercise/sets/reps/weight — at the gym you're
    // usually logging several sets of the same lift back to back.
  }
  // Logs every set from your last workout day again, dated today.
  function repeatLastWorkout() {
    const last = lastWorkoutDay(gym.workouts, todayStr());
    if (!last) return;
    const added = last.sets.map(w => ({ id: uid(), date: todayStr(), exercise: w.exercise, muscle: w.muscle || '', sets: w.sets, reps: w.reps, weight: w.weight, ...(w.minutes ? { minutes: w.minutes, miles: w.miles || '' } : {}) }));
    updateGym({ ...gym, workouts: [...added.slice().reverse(), ...gym.workouts] });
    celebrate(`💪 Logged ${added.length} set${added.length === 1 ? '' : 's'} from ${fmtDate(last.date)}`);
  }
  // ⭐ in the Gym book: saved exercises show up as quick picks in "Log a set".
  function toggleFavorite(name) {
    const favs = gym.favorites || [];
    updateGym({ ...gym, favorites: favs.includes(name) ? favs.filter(n => n !== name) : [...favs, name] });
  }
  function updateSplitDay(idx, value) {
    const split = gym.split.map((s, i) => (i === idx ? { ...s, type: value } : s));
    updateGym({ ...gym, split });
  }

  // Habits and reminders are one list: a habit with a `time` is a reminder.
  // `schedule` is kept as a copy derived from the habits, because the
  // reminder bell, push server and calendar export all read it.
  function withSchedule(r) {
    return { ...r, schedule: scheduleFromHabits(r.habits) };
  }
  function addHabit(name, category, time, weeklyTarget) {
    const habit = { id: uid(), name, category: category || 'personal' };
    if (time) habit.time = time;
    if (Number.isInteger(weeklyTarget) && weeklyTarget >= 1 && weeklyTarget <= 6) { habit.weeklyTarget = weeklyTarget; statsWeeklyTargetSet(todayStr()); }
    updateRoutine(withSchedule({ ...routine, habits: [...routine.habits, habit] }));
  }
  // "How often?": 0 = every day (the field is removed), 1–6 = times a week.
  function setHabitTarget(id, target) {
    // Old weeks keep the target they were played under (see withWeeklyTarget).
    const habits = routine.habits.map(h => (h.id === id ? withWeeklyTarget(h, target, todayStr()) : h));
    if (Number.isInteger(target) && target >= 1 && target <= 6) statsWeeklyTargetSet(todayStr());
    updateRoutine({ ...routine, habits });
  }
  // Renaming keeps the habit's id, so its whole history and streak stay with it.
  function renameHabit(id, name) {
    const clean = (name || '').trim().slice(0, 80);
    if (!clean) return false;
    const habits = routine.habits.map(h => (h.id === id ? { ...h, name: clean } : h));
    updateRoutine(withSchedule({ ...routine, habits }));
    return true;
  }
  function setHabitTime(id, time) {
    const habits = routine.habits.map(h => {
      if (h.id !== id) return h;
      const next = { ...h };
      if (time) next.time = time; else delete next.time;
      return next;
    });
    updateRoutine(withSchedule({ ...routine, habits }));
  }
  // Deleting a habit takes its ticks out of every day, so a mis-tap would wipe
  // its whole streak history. It returns everything it removed, so the
  // Routine tab can offer Undo (restoreHabit puts it all back).
  //
  // It runs after the row has slid away (~0.4 s), so it must read the routine as
  // it is NOW: the copy from the tap would erase anything ticked in between.
  const latestRoutine = useRef(routine);
  latestRoutine.current = routine;
  function deleteHabit(id) {
    const routine = latestRoutine.current;
    const index = routine.habits.findIndex(h => h.id === id);
    if (index < 0) return null;
    const habit = routine.habits[index];
    const { logs, shown, days, kept } = dropHabitTicks(routine, id);
    // Spread the existing routine first so other fields (moodLog) survive.
    updateRoutine(withSchedule({ ...routine, habits: routine.habits.filter(h => h.id !== id), logs, shown }));
    return { habit, index, days, kept };
  }
  function restoreHabit({ habit, index, days, kept }) {
    if (routine.habits.some(h => h.id === habit.id)) return;
    const habits = [...routine.habits];
    habits.splice(Math.min(index, habits.length), 0, habit);
    updateRoutine(withSchedule({ ...routine, habits, ...putBackHabitTicks(routine, habit.id, { days, kept }) }));
  }
  // Streak protection: skip one habit for a day, or take a whole rest day.
  // Either way the streak survives (see currentStreak in lib/progress.js).
  function skipHabit(id, date) {
    const cur = routine.skips[date] || [];
    const next = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id];
    updateRoutine({ ...routine, skips: { ...routine.skips, [date]: next } });
  }
  function toggleRestDay(date) {
    const on = routine.restDays.includes(date);
    updateRoutine({ ...routine, restDays: on ? routine.restDays.filter(d => d !== date) : [...routine.restDays, date] });
    if (!on) celebrate('😴 Rest day. Your streaks are safe.');
  }
  // Starting a challenge while another runs switches to it: the old one's own
  // habits go (unless the new challenge uses the same habit), yours stay.
  function startChallenge(templateId) {
    const t = CHALLENGES.find(c => c.id === templateId);
    if (!t) return;
    const old = routine.challenge;
    const wanted = new Set(t.habits.map(([name]) => name.toLowerCase()));
    const drop = new Set(((old && old.createdIds) || []).filter(id => {
      const h = routine.habits.find(x => x.id === id);
      return h && !wanted.has(h.name.trim().toLowerCase());
    }));
    const keptCreated = new Set(((old && old.createdIds) || []).filter(id => !drop.has(id)));
    const habits = routine.habits.filter(h => !drop.has(h.id));
    const habitIds = [], createdIds = [];
    for (const [name, category] of t.habits) {
      const existing = habits.find(h => h.name.trim().toLowerCase() === name.toLowerCase());
      if (existing) { habitIds.push(existing.id); if (keptCreated.has(existing.id)) createdIds.push(existing.id); continue; }
      const h = { id: uid(), name, category };
      habits.push(h); habitIds.push(h.id); createdIds.push(h.id);
    }
    updateRoutine(withSchedule({ ...routine, habits, challenge: { id: t.id, name: t.name, emoji: t.emoji, days: t.days, start: todayStr(), habitIds, createdIds } }));
    celebrate(`${t.emoji} ${t.name} starts today. Day 1 of ${t.days}!`);
  }
  // ---- goal runs ("Save $10,000 in 90 days") ----
  function startRun({ kind, name, target, unit, days }) {
    const run = { id: uid(), kind, name, target, unit: unit || '', days, start: todayStr(), log: [] };
    updateRoutine({ ...routine, runs: [...(routine.runs || []), run] });
    celebrate(`🏁 ${name}: day 1 of ${days}. Let's go!`);
  }
  function addToRun(id, amount) {
    const run = (routine.runs || []).find(r => r.id === id);
    if (!run || !(amount > 0)) return;
    const before = goalRunProgress(run, { budget, gym }, todayStr());
    if (run.kind === 'money') {
      // Money runs count Budget savings, so the money goes there.
      addToSavings(String(amount), { fromBudgetTab: false });
    } else {
      updateRoutine({ ...routine, runs: routine.runs.map(r => r.id === id ? { ...r, log: [...(r.log || []), { date: todayStr(), amount }] } : r) });
    }
    if (!before.reached && before.value + amount >= before.target) { confetti(); celebrate(`🎉 You hit your goal: ${run.name}!`); }
  }
  function endRun(id) {
    updateRoutine({ ...routine, runs: (routine.runs || []).filter(r => r.id !== id) });
  }
  function endChallenge(removeHabits) {
    const ch = routine.challenge;
    if (!ch) return;
    const drop = new Set(removeHabits ? ch.createdIds || [] : []);
    updateRoutine(withSchedule({ ...routine, challenge: null, habits: routine.habits.filter(h => !drop.has(h.id)) }));
  }
  function toggleHabit(id, date) {
    const current = routine.logs[date] || [];
    const adding = !current.includes(id);
    const next = adding ? [...current, id] : current.filter(h => h !== id);
    updateRoutine({ ...routine, logs: { ...routine.logs, [date]: next } });
    if (adding) statsHabitTicked();
    if (adding && date === todayStr()) {
      const habit = routine.habits.find(h => h.id === id);
      // Back after exactly one missed day: a short "Bounced back" toast, at most once a day.
      // (Checked on the routine from before this tick; the rule only looks at earlier days.)
      if (isBounceTick(habit, routine, date)) {
        let shown = false;
        try { shown = localStorage.getItem(bounceKey(profile)) === date; localStorage.setItem(bounceKey(profile), date); } catch { /* not important */ }
        if (!shown) setBounce(true);
      }
      // A weekly habit just reached its target: celebrate once per habit per week.
      if (isWeekly(habit)) {
        const after = weeklyProgress(habit, { ...routine, logs: { ...routine.logs, [date]: next } }, date);
        const before = weeklyProgress(habit, routine, date);
        const key = `${profile}|${id}|${after.start}`;
        if (after.status === 'done' && before.status !== 'done' && !weeklyCheered(key)) {
          markWeeklyCheered(key);
          confetti();
          celebrate(`🎉 Weekly target hit: ${habit.name} ${after.done} of ${after.target}`);
          return;
        }
      }
      // Ticked the last daily habit of the day (skipped ones don't count): party.
      // Weekly habits never block this, since they aren't due every day.
      const skipped = routine.skips[date] || [];
      const due = routine.habits.filter(h => !isWeekly(h) && !skipped.includes(h.id));
      if (due.length && due.every(h => next.includes(h.id))) confetti();
    }
  }
  function setMood(date, moodIdx) {
    updateRoutine({ ...routine, moodLog: { ...routine.moodLog, [date]: moodIdx } });
    setCheer(cheerFor(moodIdx, date));
    if (cheerTimer.current) clearTimeout(cheerTimer.current);
    cheerTimer.current = setTimeout(() => setCheer(null), 5000);
  }
  function handleAddHabit() {
    if (!newHabitName.trim()) return;
    addHabit(newHabitName.trim(), newHabitCategory, newHabitTime, newHabitTarget);
    setNewHabitName('');
    setNewHabitTime('');
    setNewHabitTarget(0);
  }


  function setMonthlyBudget(amt) {
    updateBudget({ ...budget, monthlyBudget: amt });
  }
  const lineName = id => ((budget.weeklyPlan.find(p => p.id === id) || {}).category || '').trim() || 'Line';
  function setWeeklyIncome(v) {
    updateBudget({ ...budget, weeklyIncome: v }, { label: 'Income changed', key: 'income' });
  }
  function updatePlanAmount(id, amount) {
    const weeklyPlan = budget.weeklyPlan.map(p => (p.id === id ? { ...p, amount } : p));
    updateBudget({ ...budget, weeklyPlan }, { label: `${lineName(id)} amount changed`, key: `amount:${id}` });
  }
  function updatePlanCategory(id, category) {
    const weeklyPlan = budget.weeklyPlan.map(p => (p.id === id ? { ...p, category } : p));
    updateBudget({ ...budget, weeklyPlan }, { label: 'Line renamed', key: `name:${id}` });
  }
  function addPlanLine(category, amount) {
    if (!category.trim()) return;
    updateBudget({ ...budget, weeklyPlan: [...budget.weeklyPlan, { id: uid(), category: category.trim(), amount: toMoney(amount), done: false }] },
      { label: `${category.trim()} added`, key: `add:${uid()}` });
  }
  function deletePlanLine(id) {
    updateBudget({ ...budget, weeklyPlan: budget.weeklyPlan.filter(p => p.id !== id) },
      { label: `${lineName(id)} deleted`, key: `delete:${id}` });
  }
  // Tick a plan line as paid THIS week (ticks reset every Monday). Ticking
  // the savings line also puts that money into your savings goal, and
  // unticking takes it back out, so the two never disagree.
  function togglePlanDone(id) {
    const today = todayStr();
    const line = budget.weeklyPlan.find(p => p.id === id);
    if (!line) return;
    const wasPaid = paidThisWeek(line, today);
    let goalNext = budget.goal;
    let linkId = line.goalEntryId || null;
    if (isSavingsLine(line, budget.goal.name)) {
      const history = budget.goal.history || [];
      if (!wasPaid && Number(line.amount) > 0) {
        linkId = uid();
        goalNext = { ...budget.goal, saved: (Number(budget.goal.saved) || 0) + Number(line.amount),
          history: [...history, { id: linkId, date: today, amount: Number(line.amount), from: 'plan' }] };
        celebrate(`💰 ${fmtMoney(line.amount)} added to ${budget.goal.name || 'savings'}`);
      } else if (wasPaid && linkId) {
        const entry = history.find(e => e.id === linkId);
        if (entry) goalNext = { ...budget.goal, saved: Math.max(0, (Number(budget.goal.saved) || 0) - Number(entry.amount)),
          history: history.filter(e => e.id !== linkId) };
        linkId = null;
      }
    }
    const weeklyPlan = budget.weeklyPlan.map(p => (p.id === id
      ? { ...p, done: !wasPaid, doneWeek: wasPaid ? null : weekStart(today), goalEntryId: linkId }
      : p));
    updateBudget({ ...budget, weeklyPlan, goal: goalNext },
      { label: `${lineName(id)} ${wasPaid ? 'unticked' : 'marked paid'}`, key: `tick:${uid()}` });
  }
  // Undo one savings deposit (the "×" next to it in Recent).
  function removeSavingsEntry(entryId) {
    const history = budget.goal.history || [];
    const entry = history.find(e => e.id === entryId);
    if (!entry) return;
    const weeklyPlan = budget.weeklyPlan.map(p => (p.goalEntryId === entryId ? { ...p, done: false, doneWeek: null, goalEntryId: null } : p));
    updateBudget({ ...budget, weeklyPlan, goal: { ...budget.goal,
      saved: Math.max(0, (Number(budget.goal.saved) || 0) - (Number(entry.amount) || 0)),
      history: history.filter(e => e.id !== entryId) } },
      { label: `${fmtMoney(entry.amount)} removed from savings`, key: `remove:${entryId}` });
  }
  // Deliberately independent from the weekly plan below — the goal's target
  // pace and someone's actual weekly plan don't have to match (they might be
  // saving faster/slower than the "needed" pace on purpose). This only
  // updates the projection shown in the goal panel.
  function updateWeeklySavingsAmount(amount) {
    updateGoal('weeklySavingsAmount', Number(amount) || 0);
  }
  // BUG FIX: "Log this week" previously recorded real transactions but never
  // touched goal.saved, so the car-fund bar and the transaction ledger could
  // silently diverge. Now any weekly-plan line whose category matches the
  // goal name (or contains "saving") also adds to goal.saved here.
  //
  // BUG FIX: the button gave zero visible feedback on click — nothing on
  // screen changed, so a user had no way to tell it worked and would often
  // click it again "to make sure," silently doubling every transaction each
  // extra click. Now a same-day re-click asks for confirmation instead of
  // logging again automatically, and a successful log shows a brief inline
  // confirmation on the button itself (see logConfirmed state below).
  function logWeeklyPlan() {
    const date = todayStr();
    if (budget.lastLoggedDate === date) {
      const ok = window.confirm("You already logged this week's plan today — log it again? This adds a second set of transactions.");
      if (!ok) return;
    }
    const incomeTx = { id: uid(), date, type: 'income', amount: budget.weeklyIncome, category: 'Paycheck' };
    const expenseTxs = budget.weeklyPlan.map(p => ({ id: uid(), date, type: 'expense', amount: p.amount, category: p.category }));
    const goalNameLower = (budget.goal.name || '').toLowerCase();
    // goalNameLower must be non-empty before the includes() check — an empty
    // string matches every category and would count ALL plan lines as savings.
    const savingsThisWeek = budget.weeklyPlan
      .filter(p => p.category.toLowerCase().includes('saving') || (goalNameLower && p.category.toLowerCase().includes(goalNameLower)))
      .reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);

    // Debt-first: if there's an outstanding debt amount, this week's savings
    // pay that down before anything counts toward the goal — mirrors a
    // debt-payoff-then-save plan instead of running both at once.
    const debtRemaining = budget.goal.debtCleared ? 0 : (Number(budget.goal.debtAmount) || 0);
    let toDebt = 0, toGoal = savingsThisWeek;
    if (debtRemaining > 0) {
      toDebt = Math.min(debtRemaining, savingsThisWeek);
      toGoal = savingsThisWeek - toDebt;
    }
    const newDebtRemaining = Math.max(0, debtRemaining - toDebt);

    updateBudget({
      ...budget,
      transactions: [incomeTx, ...expenseTxs, ...budget.transactions],
      lastLoggedDate: date,
      goal: {
        ...budget.goal,
        saved: (Number(budget.goal.saved) || 0) + toGoal,
        debtAmount: newDebtRemaining,
        debtCleared: budget.goal.debtCleared || newDebtRemaining === 0 && debtRemaining > 0,
      },
    });
    setLogConfirmed(true);
    setTimeout(() => setLogConfirmed(false), 2500);
  }
  function updateGoal(field, value) {
    updateBudget({ ...budget, goal: { ...budget.goal, [field]: value } }, { label: 'Goal changed', key: `goal:${field}` });
  }
  // Several goal fields in one save (the Edit goal form).
  function updateGoalFields(fields) {
    updateBudget({ ...budget, goal: { ...budget.goal, ...fields } }, { label: 'Goal updated', key: `goal-edit:${uid()}` });
  }
  // Adds to the running total instead of requiring you to work out and
  // retype the whole new "Saved so far" number by hand each time. Follows
  // the same debt-first rule as logWeeklyPlan: an outstanding debt gets paid
  // down before anything counts toward the savings goal.
  // Savings go straight to the goal. (This used to pay down a debt amount
  // first; that section is no longer on screen, so it would have looked like
  // savings weren't going up.)
  // fromBudgetTab=false (a money goal run on Routine): no Undo, since undoing
  // only the budget half would leave the run out of step.
  function addToSavings(amountStr, { fromBudgetTab = true } = {}) {
    // Money is kept to the cent: $12.555 is saved as $12.56, never as $12.555.
    const amount = toMoney(amountStr);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const id = uid();
    const history = [...(budget.goal.history || []), { id, date: todayStr(), amount }];
    const before = Number(budget.goal.saved) || 0;
    updateBudget({ ...budget, goal: { ...budget.goal, saved: before + amount, history } },
      fromBudgetTab ? { label: `${fmtMoney(amount)} added to savings`, key: `deposit:${id}` } : null);
    setAddSavingsAmount('');
    // Just crossed the savings goal: party.
    const target = Number(budget.goal.target) || 0;
    if (target > 0 && before < target && before + amount >= target) { confetti(); celebrate(`🎉 You reached your ${budget.goal.name || 'savings'} goal!`); }
  }
  function toggleBillPaid(id, monthKey) {
    const current = budget.billPayments[monthKey] || [];
    const next = current.includes(id) ? current.filter(b => b !== id) : [...current, id];
    updateBudget({ ...budget, billPayments: { ...budget.billPayments, [monthKey]: next } });
  }
  function addBill(name, amount) {
    updateBudget({ ...budget, bills: [...budget.bills, { id: uid(), name, amount }] });
  }
  function deleteBill(id) {
    updateBudget({ ...budget, bills: budget.bills.filter(b => b.id !== id) });
  }
  function editBill(id, name, amount) {
    updateBudget({ ...budget, bills: budget.bills.map(b => b.id === id ? { ...b, name, amount: Number(amount) || 0 } : b) });
  }
  function handleAddBill() {
    if (!billName.trim() || billAmount === '') return;
    addBill(billName.trim(), Number(billAmount) || 0);
    setBillName(''); setBillAmount('');
  }



  // Real-Life Build: read-only rating made from what you already log.
  // Only worked out again when something you logged changes, not on every tab switch.
  const buildDay = todayStr(), buildReady = !!profile && !loading;
  const build = useMemo(() => (buildReady ? playerBuild({ routine, gym, budget, notes: notesData.notes }, buildDay) : null), [buildReady, routine, gym, budget, notesData.notes, buildDay]);
  const buildOvr = build ? build.ovr : null, buildLevel = build ? build.level : null;
  // Cheer when your OVR or level goes up since you last had the app open.
  // The last seen numbers live on this device only, per profile.
  useEffect(() => {
    if (!profile || buildOvr == null) return;
    const key = `device:build-seen:${profile}`;
    let cancelled = false;
    loadKey(key, null).then(seen => {
      if (cancelled) return;
      // Don't cover a toast that's already up (e.g. a new personal record).
      if (cheerTimer.current && document.querySelector('[data-cheer]')) { /* skip */ }
      else if (seen && buildLevel > seen.level) { confetti({ count: 50 }); celebrate(`⬆️ Level up! You're now level ${buildLevel}.`); }
      else if (seen && buildOvr > seen.ovr) celebrate(`📈 Your Score went up to ${buildOvr}!`);
      if (seen && seen.ovr !== buildOvr) setOvrTipDue(true);
      if (!seen || seen.ovr !== buildOvr || seen.level !== buildLevel) {
        window.storage.set(key, JSON.stringify({ ovr: buildOvr, level: buildLevel })).catch(() => {});
      }
    });
    return () => { cancelled = true; };
  }, [profile, buildOvr, buildLevel]);

  // Milestones (Day 7 / 30 / 100 shown up): a full-screen moment when one more
  // day takes you across the line. Each is shown once per profile, on this phone.
  const [milestone, setMilestone] = useState(null);
  const [bounce, setBounce] = useState(false);          // the "Bounced back" toast
  const [shareSheet, setShareSheet] = useState(null);   // the picture-card sheet ({ kind, data }) or null
  const shownUp = profile && !loading ? daysShownUp(routine, gym.workouts.map(w => w.date), todayStr()) : null;
  const shownPrev = useRef(null);
  useEffect(() => {
    if (shownUp == null) { shownPrev.current = null; return; }   // still loading, or no profile
    const before = shownPrev.current;
    shownPrev.current = shownUp;
    if (before == null) return;                                  // first look at this profile: never a party
    let seen = 0;
    try { seen = Number(localStorage.getItem(milestoneKey(profile))) || 0; } catch { /* not important */ }
    const m = crossedMilestone(before, shownUp, seen);
    if (!m) return;
    try { localStorage.setItem(milestoneKey(profile), String(m)); } catch { /* worst case it shows again */ }
    setBounce(false);                                            // a milestone is bigger news than the comeback toast
    setTimeout(() => setMilestone(m), 500);                      // let the tick pop first
  }, [profile, shownUp]);
  useEffect(() => { setMilestone(null); setShareSheet(null); setBounce(false); }, [profile]);

  // One step back (see the back-button effect at the top). False = nothing left to go back to.
  goBack.current = () => {
    if (!profile) {
      if (pickerMode === 'list') return false;
      setPickerError(''); setPickerPassword(''); setPickerPassword2(''); setPickerMode('list');
      return true;
    }
    if (tab === 'home') return false;
    setTab('home');
    return true;
  };

  if (!profile) {
    return <ProfilePicker firstPicks={firstPicks} setFirstPicks={setFirstPicks} confirmResetProfilePassword={confirmResetProfilePassword} confirmDeleteProfile={confirmDeleteProfile} confirmExportProfile={confirmExportProfile} confirmImportLocked={confirmImportLocked} confirmNewProfile={confirmNewProfile} confirmRenameProfile={confirmRenameProfile} confirmUnlock={confirmUnlock} handleImportFile={handleImportFile} importFileRef={importFileRef} newProfileName={newProfileName} openUnlock={openUnlock} pickerError={pickerError} pickerMode={pickerMode} pickerPassword={pickerPassword} pickerPassword2={pickerPassword2} pickerTarget={pickerTarget} pickerTheme={pickerTheme} profileList={profileList} profileListLoading={profileListLoading} setNewProfileName={setNewProfileName} setPickerError={setPickerError} setPickerMode={setPickerMode} setPickerPassword={setPickerPassword} setPickerPassword2={setPickerPassword2} setPickerTheme={setPickerTheme} />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
        <span className="text-sm" style={{ color: 'var(--dim)' }}>Loading…</span>
      </div>
    );
  }

  const today = todayStr();
  const last7Days = getLast7Days();

  const habitsToday = routine.logs[today] || [];

  const weekDaysSet = new Set(last7Days);
  const workoutsThisWeek = new Set(gym.workouts.filter(w => weekDaysSet.has(w.date)).map(w => w.date)).size;

  const workoutsByDate = (() => {
    const map = {};
    gym.workouts.forEach(w => { (map[w.date] = map[w.date] || []).push(w); });
    return Object.entries(map).sort((a, b) => b[0].localeCompare(a[0]));
  })();

  const personalBests = (() => {
    const map = {};
    gym.workouts.forEach(w => {
      const wt = parseFloat(w.weight) || 0;
      if (wt > 0 && (!map[w.exercise] || wt > map[w.exercise])) map[w.exercise] = wt;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 5);
  })();

  const todayIdx = (new Date(today + 'T00:00:00').getDay() + 6) % 7;

  const thisMonth = today.slice(0, 7);
  const spentThisMonth = budget.transactions
    .filter(t => t.type === 'expense' && t.date.slice(0, 7) === thisMonth)
    .reduce((s, t) => s + (parseFloat(t.amount) || 0), 0);

  const billsThisMonthPaid = budget.billPayments[thisMonth] || [];
  const totalBills = budget.bills.reduce((s, b) => s + (parseFloat(b.amount) || 0), 0);
  const paidBills = budget.bills
    .filter(b => billsThisMonthPaid.includes(b.id))
    .reduce((s, b) => s + (parseFloat(b.amount) || 0), 0);
  const remainingBills = totalBills - paidBills;

  const weeklyPlanTotal = budget.weeklyPlan.reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);

  const goal = budget.goal;
  const daysLeft = Math.max(1, daysBetween(today, goal.targetDate));
  const weeksLeft = Math.max(1, Math.ceil(daysLeft / 7));
  const goalRemaining = Math.max(0, (Number(goal.target) || 0) - (Number(goal.saved) || 0));
  const weeklyNeeded = goalRemaining / weeksLeft;
  const paycheckTxs = budget.transactions.filter(t => t.category === 'Paycheck').sort((a, b) => a.date.localeCompare(b.date));
  const weeksLogged = paycheckTxs.length;
  const firstLogDate = paycheckTxs[0]?.date;
  const weeksElapsedSinceFirstLog = firstLogDate
    ? Math.max(1, Math.floor(daysBetween(firstLogDate, today) / 7) + 1)
    : 0;
  const budgetOnTrack = weeksLogged === 0 ? null : weeksLogged >= weeksElapsedSinceFirstLog;
  const budgetPctDone = Math.min(100, Math.round((Number(goal.saved) || 0) / (Number(goal.target) || 1) * 100));



  const quote = getDailyQuote(today);
  const challenge = challengeProgress(routine, today);
  const runs = (routine.runs || []).map(r => goalRunProgress(r, { budget, gym }, today));
  const week = weekSummary({ routine, gym, budget }, today);
  // Share your progress (text) with a friend or to social media.
  // The picture card (player card): opened from My Build and from a milestone.
  function openCardShare(label) {
    setShareSheet({
      kind: 'player',
      firstName: (profile || '').trim().split(/\s+/)[0] || '',     // only drawn if the person switches "Show my first name" on
      data: playerCardData({ profile, build, challenge, daysShown: shownUp || 0, bestStreak: topStreak(routine, today).best, label, link: cardLink(WEB_URL) }),
    });
  }
  async function shareProgress() {
    // Private by default: counts only. No money, no percent (a low percent reads like failure).
    const lines = [
      challenge ? `${challenge.emoji} Day ${challenge.day} of ${challenge.name}` : '💪 My week on Trackrise',
      `🔥 ${week.daysShown} of 7 days shown up`,
      `🏋️ ${week.workouts} workout${week.workouts === 1 ? '' : 's'} this week`,
    ];
    const text = lines.join('\n');
    try {
      if (isNativeApp) { await (await import('./native/share.js')).shareText(text); return; }
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text);
      celebrate('📋 Copied. Paste it anywhere!');
    } catch { /* share sheet closed */ }
  }

  return (
    <div className="app-shell" data-tab={tab} style={{ background: 'var(--bg)', color: 'var(--text)' }}>
      <style>{`
        /* Mood toast: fade in, hold, fade out — 5s, matching the timer that removes it. */
        @keyframes cheerPop {
          0% { opacity: 0; transform: translateY(10px); }
          6% { opacity: 1; transform: translateY(0); }
          88% { opacity: 1; }
          100% { opacity: 0; }
        }
      `}</style>
      {showBackup && <BackupSheet onSave={backupNow} onClose={() => setShowBackup(false)} />}
      {showMe && (
        <Suspense fallback={null}>
          <MeScreen profile={profile} shownUp={shownUp || 0} streak={topStreak(routine, today)} score={build.ovr}
            friend={routine.friend || ''} setFriend={friend => updateRoutine({ ...routine, friend })}
            onClose={() => { setShowMe(false); const b = document.querySelector('[data-testid=avatar-menu]'); if (b) b.focus(); }}
            onScore={() => { setShowMe(false); setShowBuild(true); }}
            onSettings={() => { setShowMe(false); setShowSettings(true); }}
            onBackup={() => { setShowMe(false); setShowBackup(true); }}
            onLock={() => { const me = profile; setShowMe(false); clearDrafts(); setProfile(null); openUnlock(me); window.storage.delete('device:last-profile').catch(() => {}); }}
            onSwitch={() => { setShowMe(false); clearDrafts(); setTab('home'); setProfile(null); setPickerMode('list'); window.storage.delete('device:last-profile').catch(() => {}); }} />
        </Suspense>
      )}
      {showSettings && (
        <Suspense fallback={null}>
          <SettingsScreen profile={profile} onClose={() => { setShowSettings(false); setShowMe(true); }}
            remindersOn={notifsEnabled} remindersWhenClosed={realPushArmed || isNativeApp} onReminders={toggleNotifications}
            timedHabits={routine.habits.filter(h => h.time).length} onSetTimes={() => { setShowSettings(false); setTab('routine'); }}
            restSeconds={restSeconds} onRest={pickRestLength} onBackup={() => setShowBackup(true)}
            onRename={({ name, password }) => renameProfile(profile, name, password)}
            onPassword={async ({ password, next }) => { const problem = await changePassword(profile, password, next); if (!problem) celebrate('🔑 Password changed.'); return problem; }}
            onDelete={async ({ password }) => {
              const problem = await deleteProfile(profile, password);
              if (!problem) { setShowSettings(false); clearDrafts(); setTab('home'); setPickerMode('list'); setProfile(null); }
              return problem;
            }}
            onGuide={() => { setShowSettings(false); setShowGuide('help'); }}
            onTips={() => updateGuideSeen({ ...guideSeen, tips: {} })} />
        </Suspense>
      )}
      {showBuild && (
        <Suspense fallback={null}>
          <BuildScreen build={build} profile={profile} onClose={() => setShowBuild(false)} onShare={() => openCardShare()} />
        </Suspense>
      )}
      {showPlan && (
        <Suspense fallback={null}>
          <PlanScreen plan={plan} onChange={updatePlan} onClose={() => setShowPlan(false)} today={today} onLog={logFromPlan} />
        </Suspense>
      )}
      {showGuide && (
        <Suspense fallback={null}>
          <Guide mode={showGuide} onClose={() => setShowGuide(null)} onTourDone={finishTour} onGoTo={setTab} />
        </Suspense>
      )}
      {milestone && (
        <Suspense fallback={null}>
          <Milestone day={milestone} firstName={(profile || '').split(' ')[0]} onClose={() => setMilestone(null)}
            onShare={() => openCardShare(`${milestone} days shown up`)} />
        </Suspense>
      )}
      {bounce && (
        <Suspense fallback={null}>
          <BounceToast onClose={() => setBounce(false)} />
        </Suspense>
      )}
      {shareSheet && (
        <Suspense fallback={null}>
          <ShareCardSheet kind={shareSheet.kind} data={shareSheet.data} firstName={shareSheet.firstName} onClose={() => setShareSheet(null)} />
        </Suspense>
      )}
      {cheer && (
        // Rises from the bottom, above the menu and above the Undo bar's slot:
        // a toast at the top of the screen covered whatever card was there.
        <div className="fixed inset-x-0 z-50 flex justify-center px-6" style={{ bottom: 'calc(128px + var(--rest-bar, 0px) + env(safe-area-inset-bottom, 0px))', pointerEvents: 'none' }}>
          {/* Light on dark, like the Undo bar: a toast that floats over a card
              must not look like part of it. */}
          <div data-cheer className="px-5 py-3 text-sm font-semibold text-center" style={{ background: 'var(--text)', color: 'var(--bg)', borderRadius: 999, boxShadow: '0 10px 30px rgba(0,0,0,.55)', maxWidth: 340, animation: 'cheerPop 5s ease forwards' }}>
            {cheer}
          </div>
        </div>
      )}
      <Header tab={tab} setTab={setTab} profile={profile} onOpenMe={() => setShowMe(true)} notifsEnabled={notifsEnabled} onToggleNotifs={toggleNotifications} realPushArmed={realPushArmed || isNativeApp} ovr={build.ovr} ovrChange={build.change} onOpenBuild={() => setShowBuild(true)} onOpenGuide={() => setShowGuide('help')} />
      {/* Only this middle part scrolls; the header and the bottom menu are fixed parts of the frame. */}
      <div className="app-scroll" ref={scrollRef}>
      <main key={tab} ref={mainRef} className={`${getAnimate() ? '' : 'tab-in '}max-w-md md:max-w-2xl lg:max-w-4xl mx-auto px-4 pt-3 pb-8`} style={{ paddingBottom: rest && tab !== 'gym' ? 96 : undefined }}>
        {/* Each tab's code downloads the first time you open it (faster start). */}
        {/* One explainer at a time. The tab's own tip comes first, because it
            explains the screen you are looking at; the OVR card waits its turn
            instead of stacking two boxes above the content. */}
        {!guideSeen.tips[tab] && !showGuide && tab !== 'home' ? (  /* Home explains itself: the headline and the habits are the instruction */
          <div className="look-tip"><TabTip tab={tab} onDismiss={() => hideTip(tab)} onMore={() => setShowGuide('help')} /></div>
        ) : ovrTipDue && !guideSeen.ovr && !showGuide ? (
          // The tip sits on the same colour as the top bar, so it doesn't cut the scene in two.
          <div className="look-tip"><OvrTip onDismiss={() => { setOvrTipDue(false); updateGuideSeen({ ...guideSeen, ovr: true }); }} /></div>
        ) : null}
        <Suspense fallback={<p className="text-sm py-8 text-center" style={{ color: 'var(--dim)' }}>Loading…</p>}>

        {tab === 'home' && (
          <HomeTab openMe={() => setShowMe(true)} addHabit={addHabit} removeHabit={deleteHabit} backupNow={backupNow} runs={runs} challenge={challenge} week={week} shareProgress={shareProgress} goal={goal} gym={gym} habitsToday={habitsToday} profile={profile} quote={quote} routine={routine} setTab={setTab} today={today} todayIdx={todayIdx} toggleHabit={toggleHabit} setMood={setMood} notes={notesData.notes} weekPlan={plan} openPlan={() => setShowPlan(true)} />
        )}

        {tab === 'gym' && (
          <GymTab shownUp={shownUp || 0} toggleFavorite={toggleFavorite} logFromBook={logFromBook} repeatLastWorkout={repeatLastWorkout} lastDay={lastWorkoutDay(gym.workouts, today)} deleteWorkout={deleteWorkout} gDate={gDate} gExercise={gExercise} gMuscle={gMuscle} gReps={gReps} gSets={gSets} gWeight={gWeight} gMinutes={gMinutes} setGMinutes={setGMinutes} gMiles={gMiles} setGMiles={setGMiles} gym={gym} handleAddWorkout={handleAddWorkout} restSeconds={restSeconds} pickRestLength={pickRestLength} rest={rest} adjustRest={adjustRest} stopRest={stopRest} handleExerciseChange={handleExerciseChange} personalBests={personalBests} setGDate={setGDate} selectMuscle={selectMuscle} setGReps={setGReps} setGSets={setGSets} setGWeight={setGWeight} splitStripRef={splitStripRef} todayIdx={todayIdx} updateSplitDay={updateSplitDay} workoutsByDate={workoutsByDate} weekPlan={plan} openPlan={() => setShowPlan(true)} logFromPlan={logFromPlan} />
        )}

        {tab === 'routine' && (
          <RoutineTab shownUp={shownUp || 0} runs={runs} startRun={startRun} addToRun={addToRun} endRun={endRun} challenge={challenge} skipHabit={skipHabit} toggleRestDay={toggleRestDay} startChallenge={startChallenge} endChallenge={endChallenge} deleteHabit={deleteHabit} restoreHabit={restoreHabit} habitsToday={habitsToday} handleAddHabit={handleAddHabit} last7Days={last7Days} newHabitCategory={newHabitCategory} newHabitName={newHabitName} newHabitTime={newHabitTime} newHabitTarget={newHabitTarget} setNewHabitTarget={setNewHabitTarget} setHabitTarget={setHabitTarget} routine={routine} renameHabit={renameHabit} setHabitTime={setHabitTime} setMood={setMood} setNewHabitCategory={setNewHabitCategory} setNewHabitName={setNewHabitName} setNewHabitTime={setNewHabitTime} today={today} toggleHabit={toggleHabit} />
        )}

        {tab === 'budget' && (
          <BudgetTab shownUp={shownUp || 0} updateGoalFields={updateGoalFields} removeSavingsEntry={removeSavingsEntry} today={today} addPlanLine={addPlanLine} addSavingsAmount={addSavingsAmount} addToSavings={addToSavings} budget={budget} deletePlanLine={deletePlanLine} goal={goal} planAmount={planAmount} planCategory={planCategory} setAddSavingsAmount={setAddSavingsAmount} setPlanAmount={setPlanAmount} setPlanCategory={setPlanCategory} setWeeklyIncome={setWeeklyIncome} togglePlanDone={togglePlanDone} updateGoal={updateGoal} updatePlanAmount={updatePlanAmount} updatePlanCategory={updatePlanCategory} weeklyPlanTotal={weeklyPlanTotal} />
        )}
        {tab === 'budget' && budgetUndo && (
          <UndoBar key={budgetUndo.label + budgetUndo.key} label={budgetUndo.label} onUndo={undoBudget} testid="budget-undo" />
        )}

        {tab === 'notes' && (
          <NotesTab shownUp={shownUp || 0} addNote={addNote} deleteNote={deleteNote} restoreNote={restoreNote} updateNote={updateNote} noteTag={noteTag} noteText={noteText} notesData={notesData} setNoteTag={setNoteTag} setNoteText={setNoteText} togglePinNote={togglePinNote} today={today} />
        )}

        </Suspense>
      </main>
      </div>
      {rest && tab !== 'gym' && (
        <RestTimer key={rest.end - rest.length * 1000} end={rest.end} length={rest.length}
          onAdjust={adjustRest} onStop={stopRest} onPickLength={pickRestLength} />
      )}
      <BottomNav tab={tab} setTab={setTab} />
    </div>
  );
}
