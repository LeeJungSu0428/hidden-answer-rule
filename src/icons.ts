// 아이콘: Lucide(ISC 라이선스) 공식 바닐라 패키지에서 쓰는 것만 가져와 문서 앞쪽 <svg> 스프라이트에 <symbol>로 넣는다.
// 마크업은 <svg class="ic"><use href="#i-이름" /></svg> 로 쓴다. 선 굵기는 CSS(.ic)에서 한 번에 정한다.

import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeftRight,
  CircleAlert,
  CircleCheck,
  Download,
  Eye,
  FileText,
  FileUp,
  Image,
  Info,
  Keyboard,
  LoaderCircle,
  Lock,
  Menu,
  Minus,
  Monitor,
  Play,
  Plus,
  RefreshCw,
  ScanEye,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  TriangleAlert,
  X,
  type IconNode,
} from 'lucide';

const ICONS: Record<string, IconNode> = {
  'arrow-left': ArrowLeft,
  'arrow-right': ArrowRight,
  book: BookOpen,
  check: Check,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'chevrons-lr': ChevronsLeftRight,
  'circle-alert': CircleAlert,
  'circle-check': CircleCheck,
  download: Download,
  eye: Eye,
  'file-text': FileText,
  'file-up': FileUp,
  image: Image,
  info: Info,
  keyboard: Keyboard,
  loader: LoaderCircle,
  lock: Lock,
  menu: Menu,
  minus: Minus,
  monitor: Monitor,
  play: Play,
  plus: Plus,
  refresh: RefreshCw,
  'scan-eye': ScanEye,
  shield: ShieldCheck,
  sliders: SlidersHorizontal,
  trash: Trash2,
  'triangle-alert': TriangleAlert,
  x: X,
};

const NS = 'http://www.w3.org/2000/svg';

/** 스프라이트를 만든다. 다른 스크립트가 아이콘을 쓰기 전에 한 번 부른다. */
export function mountIcons() {
  const sprite = document.createElementNS(NS, 'svg');
  sprite.setAttribute('aria-hidden', 'true');
  sprite.setAttribute('width', '0');
  sprite.setAttribute('height', '0');
  sprite.style.position = 'absolute';
  const defs = document.createElementNS(NS, 'defs');
  for (const [name, node] of Object.entries(ICONS)) {
    const sym = document.createElementNS(NS, 'symbol');
    sym.id = `i-${name}`;
    sym.setAttribute('viewBox', '0 0 24 24');
    for (const [tag, attrs] of node) {
      const el = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) if (v !== undefined) el.setAttribute(k, String(v));
      sym.appendChild(el);
    }
    defs.appendChild(sym);
  }
  sprite.appendChild(defs);
  document.body.prepend(sprite);
}

/** 문자열 마크업 안에 넣을 아이콘 */
export const icon = (name: string, cls = 'ic') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}" /></svg>`;
