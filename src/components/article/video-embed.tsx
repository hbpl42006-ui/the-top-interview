export function VideoEmbed({ src, title }: { src: string; title: string }) {
  // Videos from readers are files, not YouTube links.
  if (/\.mp4$|\/api\/submissions\/media\//.test(src)) {
    return <video src={src} title={title} controls playsInline preload="metadata" className="my-6 aspect-video w-full rounded-sm bg-black" />;
  }
  return (
    <div className="relative my-6 aspect-video w-full overflow-hidden rounded-sm bg-surface-muted">
      <iframe
        src={src}
        title={title}
        className="absolute inset-0 h-full w-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        loading="lazy"
      />
    </div>
  );
}
