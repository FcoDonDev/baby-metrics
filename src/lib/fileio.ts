import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Writes the text to the cache dir and opens the system share sheet. */
export async function exportTextFile(filename: string, text: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Compartir no está disponible en este dispositivo');
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: filename });
}

/** Opens the document picker and returns the file's text, or null if cancelled. */
export async function pickTextFile(): Promise<string | null> {
  // Android reports CSV mime types inconsistently, so accept any file.
  const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (res.canceled) return null;
  return new File(res.assets[0].uri).text();
}
