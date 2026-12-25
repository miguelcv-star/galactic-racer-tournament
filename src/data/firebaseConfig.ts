import type { FirebaseOptions } from 'firebase/app'

/**
 * Pega aquí la configuración web de tu proyecto de Firebase (ver README).
 * No es secreta: lo que protege los datos es firestore.rules.
 * Con `null` la página funciona en modo demo y guarda solo en este navegador.
 */
export const firebaseConfig: FirebaseOptions | null = null
