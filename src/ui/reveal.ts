// 스크롤 등장: [data-reveal] 요소가 화면에 들어오면 한 번만 .is-visible을 붙인다.
// JS가 없으면 처음부터 보이도록, 이 함수가 <html>에 js-reveal을 붙일 때만 숨김 스타일이 켜진다.

export function setupReveal(root: ParentNode = document) {
  const els = [...root.querySelectorAll<HTMLElement>('[data-reveal]')];
  if (!('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('js-reveal');
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-visible');
        io.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );
  for (const el of els) io.observe(el);
}
