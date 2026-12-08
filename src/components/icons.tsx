import type { ComponentType } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowRight,
  ArrowDownLeft,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Copy,
  Ellipsis,
  FileKey,
  Fingerprint,
  Images,
  Info,
  Lock,
  MessageCircle,
  NotebookPen,
  Plus,
  QrCode,
  Repeat,
  RotateCw,
  ScanLine,
  Search,
  Settings,
  Share,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  X,
  type LucideProps,
} from "lucide-react";

type IconProps = Omit<LucideProps, "size"> & { size?: number };

function icon(Component: ComponentType<LucideProps>, defaultSize = 20) {
  return function Icon({ size = defaultSize, ...props }: IconProps) {
    return <Component size={size} strokeWidth={2.1} {...props} />;
  };
}

export const IconSend = icon(ArrowUp);
export const IconReceive = icon(ArrowDown);
export const IconRequest = icon(Plus);
export const IconHistory = icon(Clock);
export const IconQR = icon(QrCode);
export const IconScan = icon(ScanLine, 20);
export const IconPeople = icon(Users);
export const IconWallet = icon(Wallet);
export const IconMore = icon(Ellipsis);
export const IconBack = icon(ChevronLeft, 18);
export const IconCopy = icon(Copy, 16);
export const IconCheck = icon(Check, 16);
export const IconClose = icon(X, 18);
export const IconLock = icon(Lock, 18);
export const IconSettings = icon(Settings, 19);
export const IconPlus = icon(Plus, 18);
export const IconSearch = icon(Search, 18);
export const IconWarning = icon(AlertTriangle, 18);
export const IconChevron = icon(ChevronRight, 16);
export const IconArrowRight = icon(ArrowRight, 22);
export const IconInfo = icon(Info, 18);
export const IconRepeat = icon(Repeat, 18);
export const IconChevronDown = icon(ChevronDown, 15);
export const IconShare = icon(Share, 17);
export const IconArrowUpRight = icon(ArrowUpRight, 17);
export const IconArrowDownLeft = icon(ArrowDownLeft, 17);
export const IconRefresh = icon(RotateCw, 18);
export const IconSpark = icon(Sparkles, 18);
export const IconFingerprint = icon(Fingerprint, 20);
export const IconFileKey = icon(FileKey, 18);
export const IconTrash = icon(Trash2, 18);
export const IconNotebook = icon(NotebookPen, 17);
export const IconImages = icon(Images, 17);
export const IconMessage = icon(MessageCircle, 17);
export const IconCloud = icon(Cloud, 17);
export const IconArchive = icon(Archive, 17);
