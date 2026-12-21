import {Bell,CalendarDays,ChartColumn,ChartPie,Columns3,Contact,CreditCard,Crown,Files,Images,LayoutGrid,ListChecks,MapPin,MessagesSquare,MessageSquareText,NotebookPen,Plus,Star,Table2,Timer,Truck,Users,Video,CalendarCheck,LifeBuoy,type LucideIcon,
 ArrowRight,SquareMousePointer,LoaderCircle,PanelBottom,PanelLeft,PanelLeftOpen,GalleryHorizontalEnd,Rows3,PanelsTopLeft,ChevronsUpDown,CalendarRange,ChartNoAxesColumnIncreasing,CheckCheck,Megaphone,Info,AlarmClock,BookmarkCheck,SlidersHorizontal,GalleryVerticalEnd,Share2,Search,Split,Network,FlipHorizontal2,ListOrdered,Image,Palette,BookOpen,Dock,SquareStack,AlignLeft,MoveRight,Gem,Sparkles,CalendarPlus,UserRound,Ticket,Map,Milestone,Calendar,CalendarClock,CalendarFold,Calendar1,GalleryThumbnails,Newspaper,ShoppingBag,MapPinned,RotateCcw,Funnel,PanelLeftDashed,ChevronDown,PenLine,MessageCircle,Undo2,EllipsisVertical,List
} from 'lucide-react'
import {sampleInfo,type Block,type SimpleBlock} from './assembly'
const icons:Record<SimpleBlock,LucideIcon>={chart:ChartPie,board:Columns3,sheet:Table2,check:ListChecks,note:NotebookPen,timer:Timer,rooms:MessagesSquare,agenda:CalendarDays,teamSpace:Users,editMe:Contact,inbox:Bell,insights:ChartColumn,collections:Files,gallery:Images,mapSearch:MapPin,date:CalendarCheck,reviews:Star,feed:MessageSquareText,plans:Crown,checkout:CreditCard,tracking:Truck,callLobby:Video,support:LifeBuoy}
const controls:Record<string,LucideIcon>={
 'bottom-sheet':PanelBottom,toast:MessageCircle,snackbar:Undo2,'action-sheet':EllipsisVertical,
 'primary-button':SquareMousePointer,'secondary-button':ArrowRight,'floating-action-button':Plus,'loading-button':LoaderCircle,
 'bottom-navigation':Dock,sidebar:PanelLeft,drawer:PanelLeftOpen,grid:LayoutGrid,list:List,card:PanelsTopLeft,accordion:ChevronsUpDown,'date-picker':CalendarRange,
 skeleton:Rows3,spinner:LoaderCircle,'progress-bar':ChartNoAxesColumnIncreasing,'success-state':CheckCheck,'top-banner':Megaphone,
 'inline-notice':Info,'progress-toast':AlarmClock,'multi-select-sheet':BookmarkCheck,'expanding-sheet':SlidersHorizontal,'summary-sheet':GalleryVerticalEnd,
 'share-sheet':Share2,'searchable-sheet':Search,'split-button':Split,'speed-dial':Network,'flip-card':FlipHorizontal2,'waiting-queue':ListOrdered,
 'pro-postcard':Image,'pro-studio':Palette,'pro-cover':BookOpen,'pro-dock':Dock,'pro-bridge':SquareStack,'pro-line':AlignLeft,'pro-go':MoveRight,
 'pro-candy':Gem,'pro-aurora':Sparkles,'pro-dates':CalendarPlus,'pro-profile':UserRound,'pro-ticket':Ticket,'pro-map':Map,'pro-steps':Milestone,
 'pro-month':Calendar,'pro-week':CalendarClock,'pro-wizard':CalendarFold,'pro-direct':Calendar1,'pro-gallery':GalleryHorizontalEnd,
 'pro-thumbnails':GalleryThumbnails,'pro-magazine':Newspaper,'pro-products':ShoppingBag,'pro-map-list':MapPinned,'pro-flip':RotateCcw,
 'pro-filter-sheet':Funnel,'pro-rail':PanelLeftDashed,'pro-split':ChevronDown,'pro-fab':PenLine
}
export function iconFor(id:Block):LucideIcon{
 const sample=sampleInfo(id)
 return sample?controls[sample.id]||LayoutGrid:icons[id as SimpleBlock]
}
