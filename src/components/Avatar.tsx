const TINTS = ['#F0A38A', '#D6C6EA', '#F2D98D', '#BFD9CF', '#E9B7C2'];

export function Avatar({ name }: { name: string }) {
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  const tint = TINTS[[...name].reduce((s, ch) => s + ch.charCodeAt(0), 0) % TINTS.length];
  return (
    <div className="avatar" style={{ background: tint }} aria-hidden="true">
      {initial}
    </div>
  );
}
