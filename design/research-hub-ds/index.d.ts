import type * as React from 'react';

export type IconName = 'search' | 'check' | 'check-circle' | 'x' | 'block' | 'alert' | 'info' | 'clock' | 'chevron-down' | 'chevron-right' | 'chevron-left' | 'arrow-right' | 'arrow-left' | 'file' | 'book' | 'library' | 'user' | 'users' | 'upload' | 'download' | 'inbox' | 'shield' | 'home' | 'sliders' | 'logout' | 'plus' | 'filter' | 'external' | 'more' | 'bell' | 'calendar' | 'mail' | 'hash' | 'cap' | 'menu' | 'edit' | 'copy' | 'message' | 'table' | 'eye' | 'lock' | 'layers' | 'building';
export type Band = 'original' | 'review' | 'blocked';
export type Status = 'draft' | 'awaiting' | 'accepted' | 'revision' | 'approved' | 'rejected' | 'declined' | 'completed' | 'pending' | 'verified';

export interface IconProps extends React.SVGProps<SVGSVGElement> { name: IconName; size?: number; title?: string }
export declare function Icon(props: IconProps): React.ReactElement;
export interface WordmarkProps { compact?: boolean; href?: string; className?: string }
export declare function Wordmark(props: WordmarkProps): React.ReactElement;
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> { variant?: 'primary' | 'secondary' | 'quiet' | 'link' | 'danger'; size?: 'sm' | 'md' | 'lg'; icon?: IconName; iconRight?: IconName; loading?: boolean; block?: boolean; iconOnly?: boolean; href?: string }
export declare function Button(props: ButtonProps): React.ReactElement;
export interface FieldProps { label?: React.ReactNode; htmlFor?: string; hint?: React.ReactNode; error?: React.ReactNode; count?: React.ReactNode; optional?: boolean; className?: string; children: React.ReactNode }
export declare function Field(props: FieldProps): React.ReactElement;
export interface TextInputProps extends React.InputHTMLAttributes<HTMLInputElement> { icon?: IconName; invalid?: boolean; mono?: boolean }
export declare function TextInput(props: TextInputProps): React.ReactElement;
export interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> { invalid?: boolean }
export declare function TextArea(props: TextAreaProps): React.ReactElement;
export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'defaultValue'> { options: Array<string | { value: string; label: string }>; placeholder?: string; value?: string; defaultValue?: string }
export declare function Select(props: SelectProps): React.ReactElement;
export interface CheckboxProps { label: React.ReactNode; checked?: boolean; defaultChecked?: boolean; onChange?: (checked: boolean) => void; className?: string }
export declare function Checkbox(props: CheckboxProps): React.ReactElement;
export interface KeywordInputProps { id?: string; keywords?: string[]; max?: number; placeholder?: string }
export declare function KeywordInput(props: KeywordInputProps): React.ReactElement;
export interface SearchBarProps { size?: 'lg' | 'md'; value?: string; placeholder?: string; label?: string; className?: string }
export declare function SearchBar(props: SearchBarProps): React.ReactElement;
export interface StatusBadgeProps { status: Status; children?: React.ReactNode; className?: string }
export declare function StatusBadge(props: StatusBadgeProps): React.ReactElement;
export interface SimilarityBadgeProps { score: number; className?: string }
export declare function SimilarityBadge(props: SimilarityBadgeProps): React.ReactElement;
export interface SimilarityMeterProps { score: number; verdict?: string; explanation?: string; compact?: boolean; plain?: boolean; className?: string }
export declare function SimilarityMeter(props: SimilarityMeterProps): React.ReactElement;
export interface LayerScoresProps { exact: boolean; wording: number; meaning: number; className?: string }
export declare function LayerScores(props: LayerScoresProps): React.ReactElement;
export interface MatchItemProps { title: string; id: string; year: number | string; program: string; supervisor?: string; wording: number; meaning: number; exact?: boolean; href?: string; hideLayers?: boolean; className?: string }
export declare function MatchItem(props: MatchItemProps): React.ReactElement;
export interface ResearchIdProps { value: string; size?: 'md' | 'lg'; label?: string; copyable?: boolean; plain?: boolean; className?: string }
export declare function ResearchId(props: ResearchIdProps): React.ReactElement;
export interface ResearchCardProps { title: string; student: string; supervisor: string; id: string; program: string; institute: string; /** @deprecated use institute */ department?: string; year: number | string; abstract?: string; pdf?: boolean; highlight?: string; href?: string; className?: string }
export declare function ResearchCard(props: ResearchCardProps): React.ReactElement;
export interface FacetGroupProps { title: string; options: Array<{ label: string; count: number; checked?: boolean }>; open?: boolean; limit?: number }
export declare function FacetGroup(props: FacetGroupProps): React.ReactElement;
export interface JourneyTrackProps { steps: Array<{ label: string; meta?: string; state?: 'done' | 'current' | 'upcoming' | 'later' }>; direction?: 'column' | 'row'; className?: string }
export declare function JourneyTrack(props: JourneyTrackProps): React.ReactElement;
export interface StepsProps { items: string[]; current: number; labels?: 'all' | 'current'; className?: string }
export declare function Steps(props: StepsProps): React.ReactElement;
export interface AvatarProps { name: string; size?: 'sm' | 'lg'; className?: string }
export declare function Avatar(props: AvatarProps): React.ReactElement;
export interface PersonProps { name: string; sub?: React.ReactNode; size?: 'sm' | 'lg'; className?: string }
export declare function Person(props: PersonProps): React.ReactElement;
export interface AvatarStackProps { names: string[]; max?: number; size?: 'sm' | 'lg'; className?: string }
export declare function AvatarStack(props: AvatarStackProps): React.ReactElement;
export interface TeamProps { members: Array<{ name: string; sub?: string; role: string; status?: 'joined' | 'invited' | 'declined' | 'approval'; you?: boolean; locked?: boolean }>; removable?: boolean; className?: string }
export declare function Team(props: TeamProps): React.ReactElement;
export interface RequestCardProps { team?: string[]; student: string; program: string; semester: number | string; enrollment: string; when: string; title: string; score: number; keywords?: string[]; selected?: boolean; actions?: boolean; className?: string }
export declare function RequestCard(props: RequestCardProps): React.ReactElement;
export interface NoticeProps { tone?: 'info' | 'success' | Band; title?: React.ReactNode; icon?: IconName; action?: React.ReactNode; children?: React.ReactNode; className?: string }
export declare function Notice(props: NoticeProps): React.ReactElement;
export interface TabsProps { items: Array<{ id: string; label: string; count?: number }>; active?: string; onChange?: (id: string) => void; className?: string }
export declare function Tabs(props: TabsProps): React.ReactElement;
export interface DataTableProps { columns: Array<{ key: string; label: string; numeric?: boolean; width?: number | string }>; rows: Array<Record<string, React.ReactNode>>; className?: string }
export declare function DataTable(props: DataTableProps): React.ReactElement;
export interface EmptyStateProps { title: string; body?: string; icon?: IconName; action?: React.ReactNode; className?: string }
export declare function EmptyState(props: EmptyStateProps): React.ReactElement;
export interface MetaListProps { items: Array<{ label: string; value: React.ReactNode }>; stacked?: boolean; className?: string }
export declare function MetaList(props: MetaListProps): React.ReactElement;
export interface PanelProps { title?: string; action?: React.ReactNode; flush?: boolean; className?: string; children?: React.ReactNode }
export declare function Panel(props: PanelProps): React.ReactElement;
export interface DialogProps { title: string; actions?: React.ReactNode; children?: React.ReactNode }
export declare function Dialog(props: DialogProps): React.ReactElement;
export interface ColumnMapperProps { fields: string[]; rows: Array<{ column: string; sample: string; target?: string; state: 'auto' | 'choose' | 'skip' }> }
export declare function ColumnMapper(props: ColumnMapperProps): React.ReactElement;
export interface PaginationProps { summary: string; pages?: Array<number | '…'>; current?: number; className?: string }
export declare function Pagination(props: PaginationProps): React.ReactElement;
export interface AppShellProps { nav: Array<{ label?: string; items: Array<{ label: string; icon: IconName; count?: number }> }>; active: string; user: { name: string; role: string }; crumbs?: string[]; topRight?: React.ReactNode; children?: React.ReactNode }
export declare function AppShell(props: AppShellProps): React.ReactElement;
export interface PublicHeaderProps { links?: string[] }
export declare function PublicHeader(props: PublicHeaderProps): React.ReactElement;
export interface MobileTopBarProps { back?: boolean; title?: string; right?: React.ReactNode }
export declare function MobileTopBar(props: MobileTopBarProps): React.ReactElement;
export interface BottomNavProps { active: string; items?: Array<{ label: string; icon: IconName }> }
export declare function BottomNav(props: BottomNavProps): React.ReactElement;
export interface ActionBarProps { children: React.ReactNode; className?: string }
export declare function ActionBar(props: ActionBarProps): React.ReactElement;

declare global { interface Window { ResearchHub: Record<string, unknown> } }
