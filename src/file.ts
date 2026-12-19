// Scaricare un file creato sul telefono (PDF, video, immagini, storico). Qui da solo, così la prima
// pagina non deve caricare il codice del PDF solo per questo.

export function scarica(file: File) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}
