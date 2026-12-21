
import { useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { auth } from "../lib/firebase";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
  }, []);

  return {
    user,
    loading,
    login: (email: string, password: string) =>
      signInWithEmailAndPassword(auth, email, password),
    register: (email: string, password: string) =>
      createUserWithEmailAndPassword(auth, email, password),
    logout: () => signOut(auth),
  };
}
