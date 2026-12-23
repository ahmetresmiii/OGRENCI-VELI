import { initializeApp, getApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, setPersistence, inMemoryPersistence } from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc } from 'firebase/firestore';

export type Role = 'student' | 'parent';
export const TEACHER_EMAIL = 'ogretmen@derslink.local';
const email = (role: Role, user: string) =>
  `${role}.${Array.from(new TextEncoder().encode(user.trim().toLowerCase()), b => b.toString(16).padStart(2, '0')).join('')}@derslink.local`;
const pad = (p: string) => p + '#dl-2026';

export async function teacherSignIn(pass: string) {
  const auth = getAuth(getApp());
  await setPersistence(auth, inMemoryPersistence);
  await signInWithEmailAndPassword(auth, TEACHER_EMAIL, pass);
}

export async function userSignIn(role: Role, user: string, pass: string): Promise<any> {
  const auth = getAuth(getApp());
  const db = getFirestore(getApp());
  await setPersistence(auth, inMemoryPersistence);
  const { user: u } = await signInWithEmailAndPassword(auth, email(role, user), pad(pass));
  const me = (await getDoc(doc(db, 'users', u.uid))).data();
  if (!me || me.role !== role) throw new Error('Kayıt yok');
  return (await getDoc(doc(db, role + 's', me.id))).data();
}

export const logout = () => signOut(getAuth(getApp()));

// Öğretmen oturumunu bozmadan ikinci bir bağlantıda hesap açar
let second: ReturnType<typeof initializeApp> | null = null;
export async function createLogin(role: Role, id: string, user: string, pass: string) {
  second = second || initializeApp(getApp().options, 'second');
  const auth = getAuth(second);
  await setPersistence(auth, inMemoryPersistence);
  const cred = await createUserWithEmailAndPassword(auth, email(role, user), pad(pass))
    .catch(() => signInWithEmailAndPassword(auth, email(role, user), pad(pass)));
  const db = getFirestore(getApp());
  await setDoc(doc(db, 'users', cred.user.uid), { role, id });
  await setDoc(doc(db, 'secrets', id), { password: pass, uid: cred.user.uid });
  await signOut(auth);
}
