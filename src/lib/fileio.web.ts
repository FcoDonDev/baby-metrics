import * as DocumentPicker from 'expo-document-picker';

/** Downloads the text as a file through a temporary anchor. */
export async function exportTextFile(filename: string, text: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Opens the browser file picker and returns the file's text, or null if cancelled. */
export async function pickTextFile(): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/plain', '.csv'] });
  if (res.canceled) return null;
  const asset = res.assets[0];
  return asset.file ? asset.file.text() : (await fetch(asset.uri)).text();
}
