// Central icon set for the whole app.
//
// Two families:
//  1. Custom illustrated brand icons (the provided SVGs) — used big, for the
//     logo and primary entities (PCs, documents, groups).
//  2. Phosphor monochrome icons (via react-icons) — used small/inline for
//     generic UI affordances (chevrons, plus, trash, tags, etc.).
//
// To re-theme icons later, only this file changes.
import monitorUrl from '../assets/brand/monitor.svg'
import laptopUrl from '../assets/brand/laptop.svg'
import articleUrl from '../assets/brand/article.svg'
import pictureUrl from '../assets/brand/picture.svg'
import tableUrl from '../assets/brand/table.svg'
import folderUrl from '../assets/brand/folder.svg'
import scanUrl from '../assets/brand/scan.svg'

// Wrap an imported SVG URL as a sizable <img> icon (matches the `size` API).
function brandIcon(src, label) {
  function Icon({ size = 24, className = '', style, ...rest }) {
    return (
      <img
        src={src}
        width={size}
        height={size}
        alt={label}
        aria-hidden="true"
        draggable="false"
        className={className}
        style={{ display: 'inline-block', objectFit: 'contain', ...style }}
        {...rest}
      />
    )
  }
  return Icon
}

export const Logo = brandIcon(monitorUrl, '')
export const MonitorArt = brandIcon(laptopUrl, 'PC')
export const ArticleArt = brandIcon(articleUrl, 'Document')
export const TableArt = brandIcon(tableUrl, 'Group')
export const PictureArt = brandIcon(pictureUrl, 'Image')
export const FolderBrand = brandIcon(folderUrl, 'Group')
export const ScanBrand = brandIcon(scanUrl, 'Scan')

export {
  PiScan as ScanSearch,
  PiSquaresFour as LayoutDashboard,
  PiClockCounterClockwise as History,
  PiSpinnerGap as Loader2,
  PiSun as Sun,
  PiMoon as Moon,
  PiX as X,
  PiDesktopTower as Monitor,
  PiFileText as FileText,
  PiTrash as Trash2,
  PiCaretRight as ChevronRight,
  PiCaretDown as ChevronDown,
  PiArrowLeft as ArrowLeft,
  PiGauge as Gauge,
  PiSlidersHorizontal as Sliders,
  PiFlame as Flame,
  PiTrendUp as TrendUp,
  PiArrowsOut as Maximize,
  PiPlus as Plus,
  PiFolder as Folder,
  PiFolderPlus as FolderPlus,
  PiStack as Layers,
  PiCloudArrowUp as UploadCloud,
  PiFileZip as FileArchive,
  PiTag as Tag,
  PiShieldWarning as ShieldAlert,
  PiWarning as AlertTriangle,
  PiNetwork as Network,
  PiClipboardText as ClipboardList,
  PiFunnel as ListFilter,
  PiTrophy as Trophy,
  PiChartBar as BarChart3,
  PiClock as Clock,
  PiCheckCircle as CheckCircle2,
  PiXCircle as XCircle,
  PiFolderOpen as FolderOpen,
  PiArrowsClockwise as RefreshCw,
} from 'react-icons/pi'
