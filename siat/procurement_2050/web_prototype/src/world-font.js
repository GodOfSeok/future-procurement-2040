import fontUrl from './assets/fonts/PretendardVariable.woff2';
export async function loadWorldFont() {
  const face = new FontFace('Pretendard', `url(${fontUrl})`, { weight: '100 900', display: 'swap' });
  try { document.fonts.add(await face.load()); }
  catch (error) { console.warn('World signage uses system fallback:', error); }
}
