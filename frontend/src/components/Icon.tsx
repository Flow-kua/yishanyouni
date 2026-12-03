type Props = { name: string; size?: number; className?: string };
const paths: Record<string, string> = {
  home: 'M3 10.5 12 3l9 7.5M5 9v12h5v-7h4v7h5V9',
  hanger: 'M10 5a2 2 0 1 1 3 1.7L12 8v2l9 6a1.2 1.2 0 0 1-.7 2.2H3.7A1.2 1.2 0 0 1 3 16l9-6',
  stars: 'm12 3 2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2ZM20 2v4m-2-2h4',
  book: 'M4 4h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v16h-6a3 3 0 0 0-2 1 3 3 0 0 0-2-1H4ZM12 5v16',
  mountain: 'm2 20 7-13 4 7 3-5 6 11ZM7 11l2 2 2-2',
  community: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8m8 0a4 4 0 0 1 0 8',
  plus: 'M12 5v14M5 12h14',
  close: 'm6 6 12 12M6 18 18 6',
  check: 'm5 12 4 4L19 6',
  back: 'm12 5-7 7 7 7M5 12h15',
  camera: 'M3 7h4l2-3h6l2 3h4v14H3ZM12 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  refresh: 'M20 8A9 9 0 1 0 21 15M20 3v5h-5',
  chat: 'M21 11.5a8.5 8.5 0 0 1-8.5 8.5H3l2-5A8.5 8.5 0 1 1 21 11.5',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 14v7h16v-7',
};
export function Icon({ name, size = 22, className = '' }: Props) {
  return <svg width={size} height={size} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] || paths.stars} /></svg>;
}

export function GarmentArt({ type = 'shirt' }: { type?: string }) {
  return <svg viewBox="0 0 160 180" fill="none" aria-hidden="true">
    {type === 'pants' ? <><path d="M38 25h84l-5 130H88L79 72l-9 83H40Z" fill="#6c7793" stroke="#424d6a" strokeWidth="2" /><path d="M38 40h84M79 27v45M51 26v14m58-14v14" stroke="#424d6a" strokeWidth="2" /></> : type === 'coat' ? <><path d="m57 30-28 13-18 88 23 7 13-53-1 71h68l-1-71 13 53 23-7-18-88-28-13Z" fill="#b4c4bb" stroke="#5b776c" strokeWidth="2"/><path d="m57 30 23 27 23-27M80 57v99M57 30l-3 29 16 12-10 9 20 38m23-88 3 29-16 12 10 9-20 38M52 117h16m25 0h15" stroke="#5b776c" strokeWidth="2"/></> : <><path d="m53 28-35 20 13 37 23-10v77h53V75l23 10 13-37-35-20c-12 15-43 15-55 0Z" fill="#f8f4ed" stroke="#beb4ad" strokeWidth="2"/><path d="M53 28c5 27 48 27 55 0M55 140h51" stroke="#beb4ad" strokeWidth="2"/></>}
  </svg>;
}
