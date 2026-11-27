'use client';
import {FeedbackFields} from '../components/feedback-fields';
import { FieldLabel } from '../components/req';
import { STAGES, NEEDS_OUTCOME, discussionStage, deadlineState, stageToStatus, automaticSummary, briefFacts } from '../lib/brief';
import {recentInteractions,leaderConnections,actionAgeing,feedbackThemes,acknowledgementPoints} from '../lib/relationship-insights';

import { reminders } from '../lib/reminders';
import { JobStatus } from '../components/job-status';
import { WorkspaceAccess } from '../components/workspace-access';
import type { Membership } from '../lib/policy';
import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  LayoutDashboard, Building2, MessagesSquare, MessageSquareText, ListTodo, ListChecks, FileText,
  ChartNoAxesCombined, CalendarDays, Bell, Settings, Search, Plus, ChevronDown,
  ArrowUpRight, ArrowRight, ArrowLeft, MoreHorizontal, PanelLeftClose, Check, Clock,
  TriangleAlert, X, Download, ShieldCheck, CheckCircle2, Users, Activity, Sparkles,
  TrendingUp, TrendingDown, AlertCircle, Target, Filter, Calendar, User, Mail,
  Phone, MapPin, Briefcase, Eye, Edit2, Trash2, Copy, ExternalLink, Mic, Paperclip,
  ChevronRight, Star, Zap, BarChart3, PieChart, ArrowDownRight, RefreshCw, Grip,
  Circle, CircleDot, Square, CheckSquare, Flag, Hash, Bookmark, Archive, Send,
  ShieldAlert, UserPlus, FileUp, Image as ImageIcon, File as FileIcon, CheckCheck,
  MessageSquarePlus, ChevronLeft,
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  BarChart, Bar, PieChart as RechartsPieChart, Pie, Cell, Legend, LineChart, Line
} from 'recharts';
import {
  demo, overdue, customers, feedbackRecords, actionItems, meetingRecords,
  getOwnerInitials, getMonthlyFeedbackStats, getFeedbackByCategory,
  getFeedbackByFunction, getFeedbackByCustomer, getActionsByStatus, getCustomerRiskMetrics, gccLeaders as demoLeaders,
  businessFunctions, feedbackCategories, meetingTypes, stakeholders,
  type RecordItem
} from '../lib/data';

// ============================================================================
// NAVIGATION CONFIGURATION
// ============================================================================

const navigation = [
  ['Overview', LayoutDashboard, 'dashboard'],
  ['Customer 360°', Building2, 'customers'],
  ['Meetings & Interactions', MessagesSquare, 'meetings'],
  ['Feedback Hub', MessageSquareText, 'feedback'],
  ['Action Tracker', ListTodo, 'actions'],
  ['Escalations', ShieldAlert, 'escalations'],
  ['Customer Briefs', FileText, 'briefs'],
  ['Analytics & Insights', ChartNoAxesCombined, 'analytics'],
  ['Calendar', CalendarDays, 'calendar'],
  ['Search', Search, 'search'],
] as const;

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

const initials = (s: string) => s?.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase() || '??';

const formatDate = (dateStr?: string) => {
  if (!dateStr) return '';
  return localDay(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

async function apiJson<T = any>(res: Response): Promise<T> {
  const type = res.headers.get('content-type') || '';
  if (!type.includes('application/json')) throw Error(`Server returned an unexpected response (status ${res.status})`);
  return await res.json() as T;
}

const isValidDate = (dateStr?: string) => !!dateStr && !Number.isNaN(new Date(dateStr).getTime());

const formatShortDate = (dateStr?: string) => {
  if (!dateStr) return '';
  return localDay(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

// Date-only strings (YYYY-MM-DD) are calendar days in the viewer's zone, not UTC midnight.
const localDay = (dateStr: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr); const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(dateStr); d.setHours(0, 0, 0, 0); return d; };
const dayDiff = (a: Date, b: Date) => Math.round((a.getTime() - b.getTime()) / 86400000);
const getRelativeTime = (dateStr?: string) => {
  if (!dateStr) return '';
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diffDays = dayDiff(today, localDay(dateStr));
  if (diffDays < 0) return formatShortDate(dateStr);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return formatShortDate(dateStr);
};

const getDaysUntil = (dateStr?: string) => {
  if (!dateStr) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return dayDiff(localDay(dateStr), today);
};

const getCurrentGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

// Attachment helpers (demo: files stored as base64 data URLs)
type Attachment = { id?:string; name: string; type: string; size: number; dataUrl?: string };

const readFileAsDataUrl = (file: File): Promise<Attachment> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({
      name: file.name,
      type: file.type,
      size: file.size,
      dataUrl: reader.result as string,
    });
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const formatFileSize = (bytes?: number) => {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const isImageAttachment = (a: Attachment) => a.type?.startsWith('image/');

// ============================================================================
// BADGE COMPONENT
// ============================================================================

function Badge({ value, size = 'default', variant }: { value?: string; size?: 'small' | 'default'; variant?: string }) {
  const className = useMemo(() => {
    const base = size === 'small' ? 'badge badge-sm' : 'badge';
    const v = (variant || value || '').toLowerCase().replace(/\s+/g, '-');
    return `${base} ${v}`;
  }, [value, size, variant]);
  
  return <span className={className}><span className="badge-dot" /> {value || 'Neutral'}</span>;
}

// ============================================================================
// PRIORITY INDICATOR
// ============================================================================

function PriorityBadge({ priority }: { priority?: string }) {
  const config = {
    Critical: { color: 'rose', icon: Flag },
    High: { color: 'amber', icon: ArrowUpRight },
    Medium: { color: 'blue', icon: Circle },
    Low: { color: 'gray', icon: ArrowDownRight },
  };
  const p = config[priority as keyof typeof config] || config.Medium;
  const Icon = p.icon;
  return (
    <span className={`priority-badge priority-${p.color}`}>
      <Icon size={10} /> {priority || 'Medium'}
    </span>
  );
}

// ============================================================================
// STAT CARD COMPONENT
// ============================================================================

function StatCard({ 
  label, 
  value, 
  icon: Icon, 
  trend, 
  trendLabel,
  status,
  onClick 
}: {
  label: string;
  value: string | number;
  icon: typeof LayoutDashboard;
  trend?: 'up' | 'down' | 'neutral';
  trendLabel?: string;
  status?: 'default' | 'warning' | 'success' | 'danger';
  onClick?: () => void;
}) {
  return (
    <button className={`stat-card ${status || ''}`} onClick={onClick}>
      <div className="stat-card-header">
        <span className="stat-card-label">{label}</span>
        <Icon size={18} className="stat-card-icon" />
      </div>
      <div className="stat-card-value">
        {value}
        {trendLabel && (
          <span className={`stat-trend ${trend || ''}`}>
            {trend === 'up' && <TrendingUp size={12} />}
            {trend === 'down' && <TrendingDown size={12} />}
            {trendLabel}
          </span>
        )}
      </div>
      {status === 'warning' && <span className="stat-card-status">Needs attention</span>}
      {status === 'success' && <span className="stat-card-status success">On track</span>}
    </button>
  );
}

// ============================================================================
// AVATAR COMPONENT
// ============================================================================

function Avatar({ 
  name, 
  size = 'default',
  variant = 0,
  image
}: { 
  name: string; 
  size?: 'xs' | 'small' | 'default' | 'large' | 'xl';
  variant?: number;
  image?: string;
}) {
  const sizeClass = `avatar avatar-${size}`;
  const toneClass = `tone-${variant % 4}`;
  
  if (image) {
    return <img src={image} alt={name} className={`${sizeClass} ${toneClass}`} />;
  }
  
  return <span className={`${sizeClass} ${toneClass}`}>{initials(name)}</span>;
}

// ============================================================================
// EMPTY STATE COMPONENT
// ============================================================================

function EmptyState({ 
  icon: Icon, 
  title, 
  description, 
  action,
  onAction
}: {
  icon: typeof LayoutDashboard;
  title: string;
  description: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon"><Icon size={32} /></div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && (
        <button data-create className="btn-primary" onClick={onAction}>
          <Plus size={16} /> {action}
        </button>
      )}
    </div>
  );
}

// ============================================================================
// SKELETON LOADER
// ============================================================================

function Skeleton({ variant = 'text', count = 1 }: { variant?: 'text' | 'card' | 'row'; count?: number }) {
  return (
    <div className="skeleton-container">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={`skeleton skeleton-${variant}`} />
      ))}
    </div>
  );
}

// ============================================================================
// SEVERITY BADGE (ESCALATIONS)
// ============================================================================

function SeverityBadge({ severity }: { severity?: string }) {
  const config: Record<string, { color: string; label: string }> = {
    critical: { color: 'rose', label: 'Critical' },
    high: { color: 'amber', label: 'High' },
    medium: { color: 'blue', label: 'Medium' },
  };
  const s = config[(severity || 'high').toLowerCase()] || config.high;
  return (
    <span className={`priority-badge priority-${s.color}`}>
      <ShieldAlert size={10} /> {s.label}
    </span>
  );
}

// ============================================================================
// ATTACHMENT UPLOADER
// ============================================================================

function AttachmentUploader({
  attachments,
  onChange, recordId, sample,
}: {
  recordId?:string; sample:boolean;
  attachments: Attachment[];
  onChange: (next: Attachment[]) => void;
}) {
  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    try {
      if(attachments.length+files.length>10)throw Error('Maximum 10 attachments per record.');
      const read:Attachment[]=[];
      for(const file of Array.from(files)) {
        if(file.size>4*1024*1024)throw Error('Maximum file size is 4 MB.');
        if(sample){read.push(await readFileAsDataUrl(file));continue;}
        if(!recordId)throw Error('Save this record first, then reopen it to attach evidence.');
        const data=new FormData();data.set('file',file);data.set('recordId',recordId);
        const res=await fetch('/api/files',{method:'POST',body:data});const result=await apiJson<Attachment & {error?:string}>(res);
        if(!res.ok)throw Error(result.error);read.push(result);
      }
      onChange([...attachments,...read]);
    }catch(e){alert((e as Error).message);}
  };

  return (
    <div className="attachment-uploader">
      <label className="attachment-upload-btn">
        <Paperclip size={14} /> Attach files
        <input
          type="file"
          multiple
          accept="image/png,image/jpeg,application/pdf"
          style={{ display: 'none' }}
          onChange={e => { handleFiles(e.target.files); e.currentTarget.value = ''; }}
        />
      </label>
      {attachments.length > 0 && (
        <div className="attachment-chips">
          {attachments.map((a, i) => (
            <span key={i} className="attachment-chip">
              {isImageAttachment(a) ? <ImageIcon size={12} /> : <FileIcon size={12} />}
              <span className="attachment-chip-name" title={a.name}>{a.name}</span>
              <small>{formatFileSize(a.size)}</small>
              <button
                type="button"
                aria-label={`Remove ${a.name}`}
                onClick={() => onChange(attachments.filter((_, idx) => idx !== i))}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// ATTACHMENT LIST (DETAIL VIEWS)
// ============================================================================

function AttachmentList({ attachments }: { attachments?: unknown }) {
  if (!Array.isArray(attachments) || attachments.length === 0) return null;
  const list = attachments as Attachment[];
  return (
    <div className="attachment-list">
      {list.map((a, i) => (
        <a
          key={i}
          href={a.id ? `/api/files?id=${encodeURIComponent(a.id)}` : a.dataUrl}
          download={a.name}
          className="attachment-list-item"
          target="_blank"
          rel="noopener noreferrer"
        >
          {isImageAttachment(a) ? (
            <img src={a.id ? undefined : a.dataUrl} alt={a.name} className="attachment-thumb" />
          ) : (
            <span className="attachment-thumb file"><FileIcon size={18} /></span>
          )}
          <span className="attachment-list-info">
            <strong title={a.name}>{a.name}</strong>
            <small>{formatFileSize(a.size)}</small>
          </span>
          <Download size={14} />
        </a>
      ))}
    </div>
  );
}

// ============================================================================
// MAIN WORKSPACE COMPONENT
// ============================================================================

const ASSIGNEE_FIELDS = new Set(['status', 'progressNotes', 'closure', 'confirmed', 'attachments']);
const ROLE_LABELS: Record<string, string> = { admin: 'Administrator', ceo: 'GCC leadership', function_head: 'Function head', relationship_owner: 'Relationship owner', action_owner: 'Action owner' };
function roleLabel(role: string) { return ROLE_LABELS[role] ?? role; }

function SignOut({ localLogin }: { localLogin: boolean }) {
  if (localLogin) {
    return (
      <form action="/signout-with-chatgpt" method="post">
        <button type="submit" role="menuitem" className="signout-link">Sign out</button>
      </form>
    );
  }
  return <a className="signout-link" href="/signout-with-chatgpt" target="_top">Sign out</a>;
}

export default function Workspace({ signedIn, userName, userEmail, localLogin }: {
  signedIn: boolean;
  userName: string;
  userEmail: string;
  localLogin: boolean;
}) {
  // State management
  const [rows, setRows] = useState<RecordItem[]>(signedIn ? [] : demo);
  const [page, setPage] = useState('Overview');
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [sentimentFilter, setSentimentFilter] = useState('All');
  const [ownerFilter, setOwnerFilter] = useState('All');
  const [statusFilter,setStatusFilter]=useState('All'),[categoryFilter,setCategoryFilter]=useState('All'),[customerFilter,setCustomerFilter]=useState('All'),[stakeholderFilter,setStakeholderFilter]=useState('');
  const [functionFilter, setFunctionFilter] = useState('All');
  const [dateRangeFilter, setDateRangeFilter] = useState<{ start: string; end: string }>({ start: '', end: '' });
  const [tab, setTab] = useState('Overview');
  const [modal, setModal] = useState<string | null>(null);
  const [edit, setEdit] = useState<RecordItem | null>(null);
  const [toast, setToast] = useState('');
  const [briefSummary, setBriefSummary] = useState<Record<string, { text: string; source: string } | 'loading'>>({});
  const [busy, setBusy] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<RecordItem | null>(null);
  const [loaded, setLoaded] = useState(!signedIn);
  const [board, setBoard] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMore,setMobileMore]=useState(false);
  const [notificationsRead, setNotificationsRead] = useState(false);
  const [sample, setSample] = useState(!signedIn);
  const [accountOpen, setAccountOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<'team' | 'alerts' | 'system'>('team');
  const [channels, setChannels] = useState<{ email: boolean; push: boolean }>({ email: true, push: true });
  const saveChannels = async (next: { email: boolean; push: boolean }) => {
    setChannels(next);
    if (!signedIn) return;
    try {
      const r = await fetch('/api/workspace', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ operation: 'preferences', data: { channels: next } }) });
      if (!r.ok) setToast('Could not save your email preference. Please retry.');
    } catch { setToast('Could not save your email preference. Check your connection and retry.'); }
  };
  const [calMonth, setCalMonth] = useState(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1); });
  const [loadError, setLoadError] = useState('');
  const [serverAlerts,setServerAlerts]=useState<ReturnType<typeof reminders>>([]);
  const [searchPage,setSearchPage]=useState(1);
  const [searchResults,setSearchResults]=useState<{rows:RecordItem[];total:number}>({rows:[],total:0});
  const [searchBusy,setSearchBusy]=useState(false);
  const [members, setMembers] = useState<Membership[]>([]);
  const [member, setMember] = useState<Membership | null>(null);
  const gccLeaders = sample ? demoLeaders : members.filter(m=>m.active).map(m=>({id:m.email,name:m.name,email:m.email,role:m.role,department:m.functions.join(', ')}));
  // Only leadership may hand a customer to someone else; other roles stay the owner of what they create.
  const assignedOnly = !sample && modal === 'action' && member?.role === 'action_owner';
  const lockedCustomerOwner = !sample && modal === 'customer' && !!member && member.role !== 'admin' && member.role !== 'ceo';
  const [viewMode, setViewMode] = useState<'table' | 'card'>('table');
  const [captureMode, setCaptureMode] = useState<'quick' | 'detailed'>('quick');
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [voiceText, setVoiceText] = useState('');

  // Feature state: modal-local collections synced into saved record
  const [modalStakeholders, setModalStakeholders] = useState<{ name: string; title: string; criticality: string; function?:string; location?:string; leaders?:string[] }[]>([]);
  const [modalParticipants, setModalParticipants] = useState<string[]>([]);
  const [modalAttachments, setModalAttachments] = useState<Attachment[]>([]);
  // Notifications marked read (in addition to the legacy "mark all" flag)
  const [readNotifications, setReadNotifications] = useState<Set<string>>(new Set());
  const [notifyPrefs, setNotifyPrefs] = useState<Record<string, boolean>>({
    overdue: true,
    meetings: true,
    critical: true,
    escalations: true,
  });

  // Data derivations
  const allCustomers = useMemo<RecordItem[]>(() => rows.filter(r => r.kind === 'customer').map(c=>{
    const feedback=rows.filter(r=>r.kind==='feedback'&&r.customerId===c.id).sort((a,b)=>(b.date||'').localeCompare(a.date||'') || (b.version||'').localeCompare(a.version||''));
    const latest=feedback[0];return {...c,sentiment:latest?.sentiment||c.sentiment,lastInteraction:latest?.date||c.lastInteraction};
  }), [rows]);
  const getCustomerName = (id?: string) => allCustomers.find(c=>c.id===id)?.title || 'Customer';
  const allActions = useMemo(() => rows.filter(r => r.kind === 'action'), [rows]);
  const allFeedback = useMemo(() => rows.filter(r => r.kind === 'feedback'), [rows]);
  const allDiscussions = useMemo(() => rows.filter(r => r.kind === 'discussion').sort((a, b) => (a.date || '').localeCompare(b.date || '') || String(a.createdAt || '').localeCompare(String(b.createdAt || ''))), [rows]);
  const allMeetings = useMemo(() => rows.filter(r => r.kind === 'meeting').sort((a, b) => (a.date || '').localeCompare(b.date || '')), [rows]);
  
  const overdueActions = useMemo(() => allActions.filter(overdue), [allActions]);
  const [briefTicks,setBriefTicks]=useState<Record<string,boolean>>(()=>{if(typeof window==='undefined')return {};try{return JSON.parse(localStorage.getItem('c360-brief-ticks')||'{}');}catch{return {};}});
  const toggleBriefTick=(key:string)=>setBriefTicks(prev=>{const next={...prev};if(next[key])delete next[key];else next[key]=true;try{localStorage.setItem('c360-brief-ticks',JSON.stringify(next));}catch{}return next;});
  const openActions = useMemo(() => allActions.filter(r => r.status !== 'Closed' && r.status !== 'Cancelled'), [allActions]);
  const criticalCustomers = useMemo(() => allCustomers.filter(c => c.sentiment === 'Critical'), [allCustomers]);
  const concernedCustomers = useMemo(() => allCustomers.filter(c => c.sentiment === 'Concerned'), [allCustomers]);
  
  const selectedCustomer = useMemo(() => allCustomers.find(r => r.id === selected), [allCustomers, selected]);
  
  const upcomingMeetings = useMemo(() => {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    return allMeetings.filter(m => m.date && m.date >= today && m.status === 'Scheduled');
  }, [allMeetings]);

  const allEscalations = useMemo(
    () => rows.filter(r => r.kind === 'escalation').sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [rows]
  );
  const openEscalations = useMemo(
    () => allEscalations.filter(e => e.status !== 'Resolved' && e.status !== 'Closed'),
    [allEscalations]
  );

  const criticalFeedback = useMemo(
    () => allFeedback.filter(f => f.sentiment === 'Critical'),
    [allFeedback]
  );

  // Generated notification feed from actionable signals
  const generatedNotifications=useMemo(()=>(sample?reminders(rows,new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'})):serverAlerts).filter(n=>notifyPrefs[n.category]),[sample,rows,serverAlerts,notifyPrefs]);
  useEffect(()=>{
    if(!signedIn||!loaded)return;
    let active=true;
    const refresh=async()=>{try{const r=await fetch('/api/notifications');if(r.ok&&active)setServerAlerts(await r.json() as ReturnType<typeof reminders>);}catch{/* Retry on the next poll. */}};
    void refresh();const interval=setInterval(refresh,60000);return()=>{active=false;clearInterval(interval);};
  },[signedIn,loaded,rows]);
  useEffect(()=>{setSearchPage(1);},[query,ownerFilter,functionFilter,sentimentFilter,dateRangeFilter,statusFilter,categoryFilter,customerFilter,stakeholderFilter]);
  useEffect(()=>{
    if(sample||page!=='Search')return;
    const controller=new AbortController();setSearchBusy(true);
    const timer=setTimeout(async()=>{try{
      const params=new URLSearchParams({q:query,status:statusFilter,category:categoryFilter,customerId:customerFilter,stakeholder:stakeholderFilter,leader:ownerFilter,function:functionFilter,sentiment:sentimentFilter,from:dateRangeFilter.start,to:dateRangeFilter.end,page:String(searchPage)});
      const response=await fetch('/api/search?'+params,{signal:controller.signal});if(!response.ok)throw Error('Search is temporarily unavailable.');
      setSearchResults(await response.json() as {rows:RecordItem[];total:number});
    }catch(e){if(!controller.signal.aborted)setToast((e as Error).message);}finally{if(!controller.signal.aborted)setSearchBusy(false);}},200);
    return()=>{clearTimeout(timer);controller.abort();};
  },[sample,page,query,ownerFilter,functionFilter,sentimentFilter,dateRangeFilter,statusFilter,categoryFilter,customerFilter,stakeholderFilter,searchPage,rows]);

  const unreadCount = useMemo(
    () => (notificationsRead ? 0 : generatedNotifications.filter(n => !readNotifications.has(n.id)).length),
    [generatedNotifications, readNotifications, notificationsRead]
  );

  // Metrics calculations
  const metrics = useMemo(() => {
    const totalFeedback = allFeedback.length;
    const positiveFeedback = allFeedback.filter(f => f.sentiment === 'Positive').length;
    const closedActions = allActions.filter(a => a.status === 'Closed').length;
    
    return {
      totalCustomers: allCustomers.length,
      totalInteractions: allFeedback.length,
      openCommitments: openActions.length,
      overdueCommitments: overdueActions.length,
      positiveRate: totalFeedback ? Math.round((positiveFeedback / totalFeedback) * 100) : 0,
      closureRate: allActions.length ? Math.round((closedActions / allActions.length) * 100) : 0,
      criticalRelationships: criticalCustomers.length,
      concernedRelationships: concernedCustomers.length,
    };
  }, [allCustomers, allFeedback, allActions, openActions, overdueActions, criticalCustomers, concernedCustomers]);

  // Chart data
  const sentimentChartData = useMemo(() => getMonthlyFeedbackStats(allFeedback), [allFeedback]);
  const categoryChartData = useMemo(() => getFeedbackByCategory(allFeedback), [allFeedback]);
  const functionChartData = useMemo(() => getFeedbackByFunction(allFeedback, allCustomers), [allFeedback, allCustomers]);
  const actionStatusData = useMemo(() => getActionsByStatus(allActions), [allActions]);
  const customerFeedbackData = useMemo(() => getFeedbackByCustomer(allFeedback, allCustomers), [allFeedback, allCustomers]);
  const riskMetrics = useMemo(() => getCustomerRiskMetrics(allCustomers, allActions), [allCustomers, allActions]);

  const leaderConnects=useMemo(()=>leaderConnections(rows),[rows]);
  const actionAgeingData=useMemo(()=>actionAgeing(rows),[rows]);

  // Persisted membership and per-user notification state.
  const refreshWorkspace = useCallback(async () => {
    if (!signedIn) return;
    const res=await fetch('/api/workspace'); const data=await res.json() as {error?:string;members:Membership[];member:Membership;preferences?:{read:string[];prefs:Record<string,boolean>;channels?:{email:boolean;push:boolean}}};
    if(!res.ok) throw Error(data.error);
    setMembers(data.members); setMember(data.member);
    if(data.preferences){setReadNotifications(new Set(data.preferences.read||[]));if(data.preferences.prefs)setNotifyPrefs(data.preferences.prefs);setChannels({email:data.preferences.channels?.email!==false,push:data.preferences.channels?.push!==false});}
  },[signedIn]);
  useEffect(()=>{refreshWorkspace().catch(e=>setToast(e.message));},[refreshWorkspace]);
  useEffect(() => {
    function checkRestoredPage(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload();
    }
    window.addEventListener('pageshow', checkRestoredPage);
    return () => window.removeEventListener('pageshow', checkRestoredPage);
  }, []);
  const savePreferences = async (read:Set<string>, prefs:Record<string,boolean>) => {
    if(!signedIn) return;
    try {
      const r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'preferences',data:{read:[...read],prefs}})});
      if(!r.ok) setToast('Could not save notification preferences. Please retry.');
    } catch {
      setToast('Could not save notification preferences. Check your connection and retry.');
    }
  };
  // Effects
  useEffect(() => {
    if (signedIn) {
      fetch('/api/records')
        .then(async r => {
          if (!r.ok) throw Error(((await r.json()) as { error: string }).error);
          return r.json() as Promise<RecordItem[]>;
        })
        .then(r => {
          setRows(r);
          setSample(false);
          setLoadError('');
          setLoaded(true);
        })
        .catch(e => {
          setLoadError(e.message);
          setLoaded(false);
        });
    }
  }, [signedIn]);

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(''), 5000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setShowCommandPalette(true);
      }
      if (e.key === 'Escape') {
        setShowCommandPalette(false);
        if (modal) setModal(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modal]);

  // Navigation handlers
  const navigateTo = useCallback((p: string) => {
    setPage(p);
    setSelected(null);
    setFilter('All');
    setSentimentFilter('All');
    setOwnerFilter('All');
    setFunctionFilter('All');
    setDateRangeFilter({ start: '', end: '' });
    setQuery('');
    setTab('Overview');
  }, []);

  const openCustomerProfile = useCallback((id: string) => {
    setSelected(id);
    setPage('Customer 360°');
    setTab('Overview');
  }, []);

  const openModal = useCallback((kind: string, record?: RecordItem) => {
    setEdit(record || null);
    setModal(kind);
    setCaptureMode('quick');
    setVoiceText(record?.title || '');
    // Hydrate modal-local collections from the record being edited
    setModalStakeholders(
      Array.isArray(record?.additionalStakeholders)
        ? (record!.additionalStakeholders as { name: string; title: string; criticality: string; function?:string; location?:string; leaders?:string[] }[])
        : []
    );
    setModalParticipants(
      Array.isArray(record?.participants) ? (record!.participants as string[]) : []
    );
    setModalAttachments(
      Array.isArray(record?.attachments) ? (record!.attachments as Attachment[]) : []
    );
  }, []);

  // Executive summary for the brief: AI when available, otherwise written from the same facts.
  const loadBriefSummary = useCallback(async (id: string) => {
    setBriefSummary(prev => ({ ...prev, [id]: 'loading' }));
    const local = () => ({ text: automaticSummary(briefFacts(rows, id, new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }))), source: 'automatic' });
    if (sample) { setBriefSummary(prev => ({ ...prev, [id]: local() })); return; }
    try {
      const res = await fetch('/api/brief-summary', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customerId: id }) });
      const body = await apiJson<{ summary?: string; source?: string; error?: string }>(res);
      if (!res.ok || !body.summary) throw Error(body.error || 'Summary unavailable');
      setBriefSummary(prev => ({ ...prev, [id]: { text: body.summary!, source: body.source || 'automatic' } }));
    } catch {
      setBriefSummary(prev => ({ ...prev, [id]: local() }));
    }
  }, [rows, sample]);
  useEffect(() => {
    if (tab === 'Brief' && selected && loaded && !briefSummary[selected]) void loadBriefSummary(selected);
  }, [tab, selected, loaded, briefSummary, loadBriefSummary]);

  // Meeting tracker: move a discussion point between stages, asking for the outcome where a stage needs it.
  const moveDiscussionStage = useCallback(async (d: RecordItem, stage: string) => {
    const hasOutcome = !!String(d.customerResponse || '').trim() || !!String(d.decision || '').trim();
    const hasAction = rows.some(r => r.id === `${d.id}:action`);
    const needsOwner = stage === 'Action Required' && !hasAction && !String(d.actionOwnerName || d.actionOwnerEmail || '').trim();
    if ((NEEDS_OUTCOME.has(stage) && !hasOutcome) || needsOwner) {
      openModal('discussion', { ...d, stage });
      setToast(needsOwner ? 'Record the response and name the action owner to move this point.' : 'Record the customer response or decision to move this point.');
      return;
    }
    setBusy(true);
    try {
      const data = { ...d, stage, status: stageToStatus(stage) };
      let result: RecordItem;
      if (sample) result = data;
      else {
        const res = await fetch('/api/records', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: d.id, version: d.version, kind: 'discussion', data }) });
        result = await apiJson<RecordItem>(res);
        if (!res.ok) throw Error(String((result as { error?: string }).error));
      }
      const related = Array.isArray(result.relatedRecords) ? result.relatedRecords as RecordItem[] : [];
      delete result.relatedRecords;
      setRows(old => [...old.filter(r => r.id !== result.id && !related.some(a => a.id === r.id)), result, ...related]);
      setToast(`Moved to ${stage}`);
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [rows, sample, openModal]);

  // Notification read helpers
  const isNotifRead = useCallback(
    (id: string) => notificationsRead || readNotifications.has(id),
    [notificationsRead, readNotifications]
  );

  const markNotifRead = useCallback((id: string) => {
    setReadNotifications(prev => {
      const next = new Set(prev);
      next.add(id);
      void savePreferences(next,notifyPrefs);
      return next;
    });
  }, [notifyPrefs, signedIn]);

  const markAllNotifsRead = useCallback(() => {
    setReadNotifications(new Set(generatedNotifications.map(n => n.id)));
    void savePreferences(new Set(generatedNotifications.map(n=>n.id)),notifyPrefs);
  }, [generatedNotifications,notifyPrefs,signedIn]);

  // Notifications grouped by type for the Notifications page
  const notificationGroups = useMemo(() => {
    const groups: {
      key: string;
      label: string;
      icon: typeof Bell;
      iconTone: 'warning' | 'info';
      items: typeof generatedNotifications;
    }[] = [
      { key: 'commitments', label: 'Commitments', icon: TriangleAlert, iconTone: 'warning', items: [] },
      { key: 'meetings', label: 'Meetings', icon: CalendarDays, iconTone: 'info', items: [] },
      { key: 'feedback', label: 'Feedback', icon: MessageSquareText, iconTone: 'warning', items: [] },
    ];
    const byKey = {
      overdue: groups[0],
      escalations: groups[0],
      meetings: groups[1],
      critical: groups[2],
    } as const;
    generatedNotifications.forEach(n => {
      byKey[n.category]?.items.push(n);
    });
    return groups.filter(g => g.items.length > 0);
  }, [generatedNotifications]);

  // Filtering
  const filterRecords = useCallback((list: RecordItem[]) => {
    return list.filter(r => {
      const searchStr = `${r.title} ${getCustomerName(r.customerId)} ${r.owner} ${r.function} ${r.category || ''} ${r.stakeholder || ''} ${r.customerRepresentative || ''}`.toLowerCase();
      const matchesQuery = !query || searchStr.includes(query.toLowerCase());
      const matchesFilter = filter === 'All' || 
        (filter === 'Overdue' ? overdue(r) : (r.sentiment === filter || r.status === filter || r.priority === filter));
      const matchesSentiment = sentimentFilter === 'All' || r.sentiment === sentimentFilter;
      const matchesOwner = ownerFilter === 'All' || r.owner === ownerFilter || r.ownerEmail === ownerFilter;
      const matchesFunction = functionFilter === 'All' || r.function === functionFilter || 
        (r.customerId && allCustomers.find(c => c.id === r.customerId)?.function === functionFilter);
      const matchesDateRange = (!dateRangeFilter.start || !r.date || r.date >= dateRangeFilter.start) &&
        (!dateRangeFilter.end || !r.date || r.date <= dateRangeFilter.end);
      const parent=allCustomers.find(c=>c.id===(r.customerId||r.id));
      const matchesExtra=page!=='Search'||((statusFilter==='All'||r.status===statusFilter)&&(categoryFilter==='All'||r.category===categoryFilter)&&(customerFilter==='All'||(r.customerId||r.id)===customerFilter)&&(!stakeholderFilter||(r.customerRepresentative?String(r.customerRepresentative):r.customerParticipants?String(r.customerParticipants):JSON.stringify([parent?.stakeholder,parent?.additionalStakeholders])).toLowerCase().includes(stakeholderFilter.toLowerCase())));
      return matchesQuery && matchesFilter && matchesSentiment && matchesOwner && matchesFunction && matchesDateRange && matchesExtra;
    });
  }, [query, filter, sentimentFilter, ownerFilter, functionFilter, dateRangeFilter, allCustomers,page,statusFilter,categoryFilter,customerFilter,stakeholderFilter]);

  // Voice input handler using Web Speech API
  const startVoiceInput = useCallback(() => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      setToast('Voice input not supported in this browser');
      return;
    }
    const speechWindow = window as unknown as {webkitSpeechRecognition?: new () => SpeechRecognizer; SpeechRecognition?: new () => SpeechRecognizer};
    const SpeechRecognition = speechWindow.webkitSpeechRecognition || speechWindow.SpeechRecognition;
    if(!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => setIsRecording(true);
    recognition.onend = () => setIsRecording(false);
    recognition.onerror = () => {
      setIsRecording(false);
      setToast('Voice input error. Please try again.');
    };
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setVoiceText(prev => prev ? `${prev} ${transcript}` : transcript);
    };

    recognition.start();
  }, []);

  // Save handler
  const handleSave = useCallback(async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data = {
      ...edit,
      ...Object.fromEntries(fd.entries()),
      ...(selected && modal !== 'customer' ? { customerId: selected } : {}),
      ownerEmail: sample ? undefined : String(fd.get('ownerEmail') || edit?.ownerEmail || member?.email || ''),
      owner: sample ? String(fd.get('owner') || '') : (members.find(m=>m.email===fd.get('ownerEmail'))?.name || edit?.owner || member?.name),
      sensitive: fd.get('sensitive') === 'on',
      allowedEmails: String(fd.get('allowedEmails') || '').split(',').map(v=>v.trim().toLowerCase()).filter(Boolean),
      requiresAction: fd.get('requiresAction') === 'on',
      stakeholderLeaders: String(fd.get('stakeholderLeaders')||'').split(',').map(s=>s.trim()).filter(Boolean),
      confirmationRequired: fd.get('confirmationRequired') === 'on',
      confirmed: fd.get('confirmed') === 'on',
      ...(modal === 'customer' ? { additionalStakeholders: modalStakeholders } : {}),
      ...(modal === 'meeting' ? { participants: modalParticipants } : {}),
      ...(modal === 'action' || modal === 'feedback' ? { attachments: modalAttachments } : {}),
    } as RecordItem;
    // Action owners may only move progress, closure, confirmation and evidence; keep everything else as assigned.
    if (assignedOnly && edit) {
      for (const key of Object.keys(data)) if (!ASSIGNEE_FIELDS.has(key)) delete (data as Record<string, unknown>)[key];
      Object.assign(data, { ...edit, status: data.status, progressNotes: data.progressNotes, closure: data.closure, confirmed: data.confirmed, attachments: data.attachments });
    }

    if (modal === 'discussion' && data.stage) data.status = stageToStatus(String(data.stage));
    // Validation
    if (modal === 'action' && data.status === 'Closed') {
      if (!data.closure) {
        setToast('Please add closure notes before closing this action.');
        return;
      }
      if (data.confirmationRequired && !data.confirmed) {
        setToast('Customer confirmation is required to close this action.');
        return;
      }
    }

    setBusy(true);
    try {
      let result: RecordItem;
      if (sample) {
        result = { ...data, id: edit?.id || crypto.randomUUID(), kind: modal!,createdAt:edit?.createdAt||new Date().toISOString() };
        if(modal==='feedback'&&data.requiresAction&&!rows.some(r=>r.kind==='action'&&r.feedbackId===result.id))result.relatedRecords=[{id:`${result.id}:action`,kind:'action',title:String(data.actionDescription),customerId:data.customerId,feedbackId:result.id,ownerEmail:data.actionOwnerEmail,owner:gccLeaders.find(l=>l.email===data.actionOwnerEmail)?.name,due:data.actionDue,status:'Open',createdAt:new Date().toISOString()}];
        setToast('Saved for this preview session. Sign in for persistent storage.');
      } else {
        const res = await fetch('/api/records', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: edit?.id || undefined, version:edit?.version, kind: modal, data }),
        });
        result = await apiJson<RecordItem>(res);
        if (!res.ok) throw Error(String((result as any).error));
        setToast('Successfully saved to your workspace');
      }
      const related=Array.isArray(result.relatedRecords)?result.relatedRecords as RecordItem[]:[];
      delete result.relatedRecords;
      setRows(old => [...old.filter(r => r.id !== result.id&&!related.some(a=>a.id===r.id)), result,...related]);
      setModal(null);
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [edit, modal, sample, selected, modalStakeholders, modalParticipants, modalAttachments, member, members,rows,gccLeaders,assignedOnly]);

  // Archive (soft-delete) a record; server hides archived records from GET.
  const archiveRecord = useCallback(async (record: RecordItem) => {
    setBusy(true);
    try {
      if (sample) {
        setRows(old => old.filter(r => r.id !== record.id));
      } else {
        const res = await fetch('/api/records', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ operation: 'archive', id: record.id, version: record.version }),
        });
        const result = await apiJson<{ error?: string }>(res);
        if (!res.ok) throw Error(result.error || 'Could not archive this record.');
        const data = await fetch('/api/records');
        if (!data.ok) throw Error('Archived; refresh to reload records.');
        setRows(await apiJson<RecordItem[]>(data));
      }
      if (record.kind === 'customer' && selected === record.id) setSelected(null);
      setArchiveTarget(null);
      setModal(null);
      setToast('Record archived');
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [sample, selected]);

  // Seed demo data
  const seedDemoData = useCallback(async () => {
    setBusy(true);
    try {
      const response=await fetch('/api/seed',{method:'POST'});
      const result=await apiJson<{error?:string}>(response); if(!response.ok) throw Error(result.error);
      const data=await fetch('/api/records'); if(!data.ok) throw Error('Import finished; refresh to load records.');
      setRows(await apiJson<RecordItem[]>(data)); setSample(false);
      setToast('Demo workspace created with fictional data');
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  // ============================================================================
  // RENDER: CUSTOMER TABLE
  // ============================================================================

  const renderCustomerTable = (list: RecordItem[]) => (
    <div className="table-container">
      <table className="data-table">
        <thead>
          <tr>
            <th>Customer / Business Unit</th>
            <th className="col-owner">Relationship Owner</th>
            <th className="col-function">Function</th>
            <th>Sentiment</th>
            <th>Open Actions</th>
            <th className="col-last">Last Interaction</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {list.map((c, i) => (
            <tr key={c.id} onClick={() => openCustomerProfile(c.id)} className="table-row-clickable">
              <td>
                <div className="customer-cell">
                  <Avatar name={c.title} size="small" variant={i} />
                  <div>
                    <strong>{c.title}</strong>
                    <small>{c.location}</small>
                  </div>
                </div>
              </td>
              <td className="col-owner">
                <div className="owner-cell">
                  <Avatar name={c.owner || ''} size="xs" variant={i + 1} />
                  <span>{c.owner}</span>
                </div>
              </td>
              <td className="col-function"><span className="function-badge">{c.function}</span></td>
              <td><Badge value={c.sentiment} /></td>
              <td>
                <span className="action-count">
                  {openActions.filter(a => a.customerId === c.id).length}
                  {overdueActions.some(a => a.customerId === c.id) && (
                    <span className="overdue-indicator">
                      <Clock size={12} /> overdue
                    </span>
                  )}
                </span>
              </td>
              <td className="col-last"><span className="date-text">{getRelativeTime(c.lastInteraction as string)}</span></td>
              <td><ArrowUpRight size={16} className="row-arrow" /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!list.length && (
        <EmptyState
          icon={Building2}
          title="No customers found"
          description="Try adjusting your filters or add a new customer to get started."
          action="Add Customer"
          onAction={() => openModal('customer')}
        />
      )}
    </div>
  );

  // ============================================================================
  // RENDER: CUSTOMER CARDS
  // ============================================================================

  const renderCustomerCards = (list: RecordItem[]) => (
    <div className="customer-cards-grid">
      {list.map((c, i) => (
        <button key={c.id} className="customer-card" onClick={() => openCustomerProfile(c.id)}>
          <div className="customer-card-header">
            <Avatar name={c.title} size="default" variant={i} />
            <Badge value={c.sentiment} size="small" />
          </div>
          <h3>{c.title}</h3>
          <p>{c.function} · {c.location}</p>
          <div className="customer-card-footer">
            <div className="customer-card-stat">
              <span className="stat-label">Open Actions</span>
              <span className="stat-value">{openActions.filter(a => a.customerId === c.id).length}</span>
            </div>
            <div className="customer-card-stat">
              <span className="stat-label">Last Contact</span>
              <span className="stat-value">{getRelativeTime(c.lastInteraction as string)}</span>
            </div>
          </div>
          <div className="customer-card-owner">
            <Avatar name={c.owner || ''} size="xs" variant={i + 1} />
            <span>{c.owner}</span>
          </div>
        </button>
      ))}
      {!list.length && (
        <EmptyState
          icon={Building2}
          title="No customers found"
          description="Try adjusting your filters or add a new customer to get started."
        />
      )}
    </div>
  );

  // ============================================================================
  // RENDER: ACTION LIST
  // ============================================================================

  const renderActionList = (list: RecordItem[]) => (
    <div className={board ? 'kanban-board' : 'action-list'}>
      {(board ? ['Open', 'In Progress', 'Delayed', 'Closed'] : ['All']).map(status => (
        <div key={status} className={board ? 'kanban-column' : ''}>
          {board && (
            <div className="kanban-column-header">
              <h3>{status}</h3>
              <span className="count">{list.filter(a => a.status === status).length}</span>
            </div>
          )}
          {list.filter(a => status === 'All' || a.status === status).map(a => (
            <button 
              key={a.id} 
              className={`action-item ${overdue(a) ? 'overdue' : ''}`}
              onClick={() => openModal('action', a)}
            >
              <div className="action-item-check">
                {a.status === 'Closed' ? <CheckSquare size={16} /> : <Square size={16} />}
              </div>
              <div className="action-item-content">
                <strong>{a.title}</strong>
                <div className="action-item-meta">
                  <span>{getCustomerName(a.customerId)}</span>
                  <span className="separator">·</span>
                  <span>{a.owner}</span>
                  {!!a.function && <><span className="separator">·</span><span>{String(a.function)}</span></>}
                  {!!a.confirmationRequired && <><span className="separator">·</span><span>{a.confirmed ? 'Customer confirmed' : 'Awaiting customer confirmation'}</span></>}
                </div>
                {a.status === 'Closed' && !!a.closure && <div className="action-item-meta"><span>Closure: {String(a.closure)}</span></div>}
              </div>
              <div className="action-item-badges">
                <PriorityBadge priority={a.priority} />
                {Array.isArray(a.attachments) && (a.attachments as Attachment[]).length > 0 && (
                  <span className="attachment-count-badge">
                    <Paperclip size={11} /> {(a.attachments as Attachment[]).length}
                  </span>
                )}
                {overdue(a) ? (
                  <span className="due-badge overdue">
                    <Clock size={12} /> Overdue
                  </span>
                ) : (
                  <span className="due-badge">{formatShortDate(a.due)}</span>
                )}
              </div>
              <Badge value={a.status} size="small" />
              {overdue(a) && (
                <span
                  role="button"
                  tabIndex={0}
                  className="escalate-btn"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    openModal('escalation', {
                      id: '',
                      kind: 'escalation',
                      title: a.title,
                      customerId: a.customerId,
                      severity: a.priority === 'Critical' ? 'critical' : 'high',
                      status: 'Open',
                      description: a.description,
                      owner: a.owner,
                      assignedTo: a.owner,
                      actionId: a.id,
                    } as RecordItem);
                  }}
                  onKeyDown={(ev) => { if (ev.key === 'Enter') ev.currentTarget.click(); }}
                >
                  <ShieldAlert size={12} /> Escalate
                </span>
              )}
            </button>
          ))}
        </div>
      ))}
      {!list.length && (
        <EmptyState
          icon={ListTodo}
          title="No actions found"
          description="All caught up! Create a new action to track commitments."
          action="Create Action"
          onAction={() => openModal('action')}
        />
      )}
    </div>
  );

  // ============================================================================
  // RENDER: FEEDBACK LIST
  // ============================================================================

  const renderFeedbackList = (list: RecordItem[]) => (
    <div className="feedback-grid">
      {list.map(f => (
        <button key={f.id} className="feedback-card" onClick={() => openModal('feedback', f)}>
          <div className="feedback-card-header">
            <span className="feedback-category">{f.category}</span>
            <Badge value={f.sentiment||f.status} size="small" />
          </div>
          <h3>{f.title}</h3>
          <p>{f.description?.slice(0, 120)}{(f.description?.length || 0) > 120 ? '...' : ''}</p>{(() => { const parts = [['appreciation','Appreciation'],['concerns','Concerns'],['suggestions','Suggestions'],['expectations','Expectations'],['immediateAction','Action needed']].filter(([key]) => f[key]); return parts.length ? <div className="feedback-sections">{parts.map(([key,label]) => <span key={key} className={`section-chip ${key}`}>{label}</span>)}</div> : null; })()}
          <div className="feedback-card-footer">
            <span className="feedback-customer">{getCustomerName(f.customerId)}{f.customerRepresentative ? ` · ${String(f.customerRepresentative)}` : ''}</span>
            <span className="feedback-date">{formatShortDate(f.date)}</span>
          </div>
          {Array.isArray(f.attachments) && (f.attachments as Attachment[]).length > 0 && (
            <span className="attachment-count-badge">
              <Paperclip size={11} /> {(f.attachments as Attachment[]).length}
            </span>
          )}
          <div className="feedback-card-owner">
            <Avatar name={f.owner || ''} size="xs" />
            <span>{f.owner}</span>
          </div>
          <span className="row-actions">
          <span role="button" tabIndex={0} className="chip-btn" onClick={ev=>{ev.stopPropagation();openModal('action',{id:'',kind:'action',title:f.title,customerId:f.customerId,feedbackId:f.id,status:'Open'});}} onKeyDown={ev=>{if(ev.key==='Enter'){ev.preventDefault();ev.currentTarget.click();}}}><ListTodo size={14} /> Follow-up action</span>
          {f.sentiment === 'Critical' && (
            <span
              role="button"
              tabIndex={0}
              className="chip-btn danger"
              onClick={(ev) => {
                ev.stopPropagation();
                openModal('escalation', {
                  id: '',
                  kind: 'escalation',
                  title: f.title,
                  customerId: f.customerId,
                  severity: 'critical',
                  status: 'Open',
                  description: f.description,
                  owner: f.owner,
                  feedbackId: f.id,
                } as RecordItem);
              }}
              onKeyDown={(ev) => { if (ev.key === 'Enter') ev.currentTarget.click(); }}
            >
              <ShieldAlert size={12} /> Escalate
            </span>
          )}
          </span>
        </button>
      ))}
      {!list.length && (
        <EmptyState
          icon={MessageSquareText}
          title="No feedback found"
          description="Capture customer feedback to build institutional memory."
          action="Capture Feedback"
          onAction={() => openModal('feedback')}
        />
      )}
    </div>
  );

  // ============================================================================
  // RENDER: MEETINGS LIST
  // ============================================================================

  const renderMeetingsList = (list: RecordItem[]) => (
    <div className="meetings-list">
      {list.map(m => {
        const daysUntil = getDaysUntil(m.date);
        const isPast = daysUntil < 0;
        return (
          <button key={m.id} className={`meeting-item ${isPast ? 'past' : ''}`} onClick={() => openModal('meeting', m)}>
            <div className="meeting-date-box">
              <span className="month">{m.date ? new Date(m.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short' }).toUpperCase() : ''}</span>
              <span className="day">{m.date?.slice(8)}</span>
            </div>
            <div className="meeting-content">
              <strong>{m.title}</strong>
              <div className="meeting-meta">
                <span>{getCustomerName(m.customerId)}</span>
                <span className="separator">·</span>
                <span>{m.type || 'Meeting'}</span>
                {!!m.location && <><span className="separator">·</span><span>{String(m.location)}</span></>}
                {!!m.customerParticipants && <><span className="separator">·</span><span>Customer: {String(m.customerParticipants)}</span></>}
              </div>
              {!!m.summary && <p className="meeting-summary">{String(m.summary).slice(0, 160)}{String(m.summary).length > 160 ? '…' : ''}</p>}
              {Array.isArray(m.participants) && (m.participants as string[]).length > 0 && (
                <div className="meeting-participants">
                  <span className="meeting-participants-avatars" aria-hidden="true">
                    {(m.participants as string[]).slice(0, 4).map((p, pi) => (
                      <span key={pi} title={p}><Avatar name={p} size="xs" variant={pi} /></span>
                    ))}
                  </span>
                  <span className="meeting-participants-count">
                    <Users size={12} /> {(m.participants as string[]).length} participant{(m.participants as string[]).length !== 1 ? 's' : ''}
                  </span>
                </div>
              )}
            </div>
            <div className="meeting-status">
              <Badge value={m.status} size="small" />
              {daysUntil > 0 && daysUntil <= 3 && (
                <span className="meeting-soon">In {daysUntil} day{daysUntil !== 1 ? 's' : ''}</span>
              )}
            </div>
            <span className="row-actions">
              {m.status==='Completed' && !allFeedback.some(f=>f.meetingId===m.id) && <span role="button" tabIndex={0} className="chip-btn primary" onClick={ev=>{ev.stopPropagation();openModal('feedback',{id:'',kind:'feedback',title:'',customerId:m.customerId,meetingId:m.id,date:m.date});}} onKeyDown={ev=>{if(ev.key==='Enter'){ev.preventDefault();ev.currentTarget.click();}}}><MessageSquarePlus size={14} /> Capture feedback</span>}
              {m.status !== 'Completed' && m.status !== 'Cancelled' && <span role="button" tabIndex={0} data-create className="chip-btn" onClick={ev=>{ev.stopPropagation();openModal('discussion',{id:'',kind:'discussion',title:'',customerId:m.customerId,meetingId:m.id,status:'Open'});}} onKeyDown={ev=>{if(ev.key==='Enter'){ev.preventDefault();ev.currentTarget.click();}}}><ListChecks size={14} /> Add point{(() => { const n = allDiscussions.filter(d => d.meetingId === m.id && (d.status || 'Open') === 'Open').length; return n ? ` (${n})` : ''; })()}</span>}
              <span role="button" tabIndex={0} className="chip-btn" onClick={(e) => { e.stopPropagation(); openCustomerProfile(m.customerId!); setTab('Brief'); }} onKeyDown={ev=>{if(ev.key==='Enter'){ev.preventDefault();ev.currentTarget.click();}}}>
                <FileText size={14} /> Brief
              </span>
            </span>
          </button>
        );
      })}
      {!list.length && (
        <EmptyState
          icon={CalendarDays}
          title="No meetings scheduled"
          description="Schedule customer meetings to maintain relationship momentum."
          action="Schedule Meeting"
          onAction={() => openModal('meeting')}
        />
      )}
    </div>
  );

  // ============================================================================
  // RENDER: ESCALATION LIST
  // ============================================================================

  const renderEscalationList = (list: RecordItem[]) => (
    <div className="escalation-list">
      {list.map(e => (
        <button key={e.id} className="escalation-item" onClick={() => openModal('escalation', e)}>
          <div className="escalation-item-main">
            <div className="escalation-item-title">
              <SeverityBadge severity={e.severity as string} />
              <strong>{e.title}</strong>
            </div>
            {e.description && (
              <p className="escalation-item-desc">
                {(e.description as string).slice(0, 140)}{(e.description as string).length > 140 ? '…' : ''}
              </p>
            )}
            <div className="escalation-item-meta">
              <span><Building2 size={12} /> {getCustomerName(e.customerId)}</span>
              <span className="separator">·</span>
              <span><User size={12} /> {(e.assignedTo as string) || e.owner || 'Unassigned'}</span>
              <span className="separator">·</span>
              <span><Clock size={12} /> {getRelativeTime(e.date)}</span>
            </div>
          </div>
          <Badge value={e.status} size="small" />
        </button>
      ))}
      {!list.length && (
        <EmptyState
          icon={ShieldAlert}
          title="No escalations found"
          description="No escalations match the current filters. Raise one from a critical feedback item or an overdue action."
          action="Raise Escalation"
          onAction={() => openModal('escalation')}
        />
      )}
    </div>
  );

  // ============================================================================
  // RENDER: CUSTOMER PROFILE
  // ============================================================================

  const renderCustomerProfile = () => {
    if (!selectedCustomer) return null;

    const customerFeedback = allFeedback.filter(f => f.customerId === selectedCustomer.id)
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const customerActions = allActions.filter(a => a.customerId === selectedCustomer.id);
    const customerMeetings = allMeetings.filter(m => m.customerId === selectedCustomer.id);
    const customerDiscussions = allDiscussions.filter(d => d.customerId === selectedCustomer.id);
    const pendingPoints = customerDiscussions.filter(d => d.status === 'Open' || !d.status);
    const answeredPoints = customerDiscussions.filter(d => d.status && d.status !== 'Open').sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const meetingFor = (d: RecordItem) => customerMeetings.find(m => m.id === d.meetingId);
    const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const nextMeeting = customerMeetings.find(m => m.status !== 'Cancelled' && m.status !== 'Completed' && String(m.date || '') >= todayStr);
    const pointTarget = (d: RecordItem) => { const m = meetingFor(d); if (!m) return nextMeeting ? `Next meeting · ${formatShortDate(nextMeeting.date)}` : 'Next meeting'; return m.status === 'Completed' && (d.status || 'Open') === 'Open' ? `Carried forward from ${formatShortDate(m.date)}` : `${m.title} · ${formatShortDate(m.date)}`; };
    const followUpFor = (d: RecordItem) => allActions.find(a => a.id === `${d.id}:action`);
    const renderDiscussionList = (items: RecordItem[]) => items.length ? (
      <div className="discussion-list">
        {items.map(d => { const action = followUpFor(d); return (
          <button key={d.id} type="button" className={`discussion-item ${String(d.status || 'Open').toLowerCase()}`} onClick={() => openModal('discussion', d)}>
            <span className="discussion-item-head"><strong>{d.title}</strong><Badge value={d.status || 'Open'} size="small" /></span>
            <span className="discussion-item-meta">{d.customerRepresentative ? `With ${String(d.customerRepresentative)} · ` : ''}{pointTarget(d)} · noted {formatShortDate(d.date)}{(d.raisedBy || d.owner) ? ` by ${String(d.raisedBy || d.owner)}` : ''}</span>
            {!!d.customerResponse && <span className="discussion-item-text"><b>Customer response:</b> {String(d.customerResponse)}</span>}
            {!!d.decision && <span className="discussion-item-text"><b>Decision:</b> {String(d.decision)}</span>}
            {action && <span className="discussion-item-action"><ListTodo size={12} /> Follow-up: {action.owner || 'Unassigned'} · due {formatShortDate(action.due)} · {action.status}</span>}
          </button>
        ); })}
      </div>
    ) : <p className="brief-empty">No discussion points yet.</p>;
    const customerOpenActions = customerActions.filter(a => a.status !== 'Closed' && a.status !== 'Cancelled');
    const customerOverdueActions = customerActions.filter(overdue);
    const customerStakeholders = (sample ? stakeholders : []).filter(s => s.customerId === selectedCustomer.id);
    const recordStakeholders = Array.isArray(selectedCustomer.additionalStakeholders)
      ? (selectedCustomer.additionalStakeholders as { name: string; title: string; criticality: string; function?:string; location?:string; leaders?:string[] }[])
      : [];

    return (
      <>
        {/* Profile Header */}
        <div className="profile-header">
          <button className="back-button" onClick={() => setSelected(null)}>
            <ArrowLeft size={16} /> All Customers
          </button>
        </div>

        <div className="profile-summary-card">
          <div className="profile-summary-main">
            <Avatar name={selectedCustomer.title} size="xl" variant={0} />
            <div className="profile-summary-info">
              <div className="profile-name-row">
                <h1>{selectedCustomer.title}</h1>
                <Badge value={selectedCustomer.sentiment} />
              </div>
              <div className="profile-meta">
                <span><Briefcase size={14} /> {selectedCustomer.function}</span>
                <span><MapPin size={14} /> {selectedCustomer.location}</span>
                <span><User size={14} /> {selectedCustomer.owner}</span>
              </div>
              {selectedCustomer.stakeholder && (
                <div className="profile-stakeholder">
                  Primary Stakeholder: <strong>{selectedCustomer.stakeholder}</strong>
                  {selectedCustomer.stakeholderTitle && <span> · {selectedCustomer.stakeholderTitle as string}</span>}
                </div>
              )}
            </div>
          </div>
          
          <div className="profile-summary-stats">
            <div className="profile-stat">
              <span className="value">{customerOpenActions.length}</span>
              <span className="label">Open Actions</span>
            </div>
            <div className="profile-stat warning">
              <span className="value">{customerOverdueActions.length}</span>
              <span className="label">Overdue</span>
            </div>
            <div className="profile-stat">
              <span className="value">{customerFeedback.length}</span>
              <span className="label">Interactions</span>
            </div>
          </div>

          <div className="profile-actions">
            <button className="btn-secondary" onClick={() => openModal('customer', selectedCustomer)}>
              <Edit2 size={16} /> Edit
            </button>
            <button data-create className="btn-secondary" onClick={() => openModal('meeting')}>
              <CalendarDays size={16} /> Schedule Meeting
            </button>
            <button data-create className="btn-secondary" onClick={() => openModal('discussion')}>
              <ListChecks size={16} /> Add Discussion Point
            </button>
            <button className="btn-primary" onClick={() => setTab('Brief')}>
              <FileText size={16} /> Prepare Brief
            </button>
            {archiveTarget?.id === selectedCustomer.id ? (
              <span className="archive-confirm" role="group" aria-label="Confirm archive">
                <span>Archive this customer?</span>
                <button type="button" className="btn-secondary danger" disabled={busy} onClick={() => void archiveRecord(selectedCustomer)}>{busy ? 'Archiving...' : 'Confirm'}</button>
                <button type="button" className="btn-secondary" disabled={busy} onClick={() => setArchiveTarget(null)}>Cancel</button>
              </span>
            ) : (
              <button type="button" className="btn-secondary danger" onClick={() => setArchiveTarget(selectedCustomer)}>
                <Archive size={16} /> Archive
              </button>
            )}
          </div>
        </div>

        {/* Profile Tabs */}
        <div className="profile-tabs">
          {['Overview', 'Timeline', 'Feedback', 'Discussions', 'Actions', 'Stakeholders', 'Analytics', 'Brief'].map(t => (
            <button 
              key={t} 
              className={`profile-tab ${tab === t ? 'active' : ''}`}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="profile-content">
          {tab === 'Overview' && (
            <div className="profile-overview">
              <div className="profile-grid">
                {/* Relationship Summary */}
                <section className="profile-section">
                  <h2>Relationship Summary</h2>
                  <div className="summary-cards">
                    <div className="summary-card">
                      <div className="summary-card-icon sentiment">
                        <Activity size={20} />
                      </div>
                      <div>
                        <h4>Current Sentiment</h4>
                        <Badge value={selectedCustomer.sentiment} />
                        {selectedCustomer.previousSentiment && selectedCustomer.previousSentiment !== selectedCustomer.sentiment && (
                          <span className="sentiment-change">
                            Previously: {selectedCustomer.previousSentiment}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="summary-card">
                      <div className="summary-card-icon interactions">
                        <MessagesSquare size={20} />
                      </div>
                      <div>
                        <h4>Total Interactions</h4>
                        <span className="summary-value">{customerFeedback.length}</span>
                        <span className="summary-note">Last: {getRelativeTime(selectedCustomer.lastInteraction as string)}</span>
                      </div>
                    </div>
                    <div className="summary-card">
                      <div className={`summary-card-icon ${customerOverdueActions.length ? 'warning' : 'success'}`}>
                        <ListTodo size={20} />
                      </div>
                      <div>
                        <h4>Open Commitments</h4>
                        <span className="summary-value">{customerOpenActions.length}</span>
                        {customerOverdueActions.length > 0 && (
                          <span className="summary-warning">{customerOverdueActions.length} overdue</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <h3 className="summary-subhead">Sentiment journey</h3>
                  {customerFeedback.length ? (
                    <ol className="sentiment-trail" aria-label="Sentiment, oldest to newest">
                      {customerFeedback.slice(0, 5).reverse().map(f => (
                        <li key={f.id} className={`trail-step ${(f.sentiment || 'none').toLowerCase()}`}>
                          <span className="trail-dot" aria-hidden="true" />
                          <span className="trail-date">{formatShortDate(f.date)}</span>
                          <span className="trail-sentiment">{f.sentiment || 'Not recorded'}</span>
                          <span className="trail-title" title={f.title}>{f.title}</span>
                        </li>
                      ))}
                    </ol>
                  ) : <p className="brief-empty">No feedback recorded yet.</p>}
                </section>

                {/* Recent Activity */}
                <section className="profile-section">
                  <div className="section-header">
                    <h2>Recent Activity</h2>
                    <button className="text-btn" onClick={() => setTab('Timeline')}>
                      View all <ArrowRight size={14} />
                    </button>
                  </div>
                  <div className="activity-list">
                    {customerFeedback.slice(0, 3).map(f => (
                      <div key={f.id} className="activity-item">
                        <div className="activity-dot" />
                        <div className="activity-content">
                          <span className="activity-date">{formatShortDate(f.date)}</span>
                          <h4>{f.title}</h4>
                          <div className="activity-meta">
                            <Badge value={f.sentiment||f.status} size="small" />
                            <span>{f.owner}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Open Commitments */}
                <section className="profile-section full-width">
                  <div className="section-header">
                    <h2>Open Commitments</h2>
                    <button className="text-btn" onClick={() => setTab('Actions')}>
                      View all <ArrowRight size={14} />
                    </button>
                  </div>
                  {renderActionList(customerOpenActions.slice(0, 5))}
                </section>
              </div>
            </div>
          )}

          {tab === 'Timeline' && (
            <section className="profile-section">
              <div className="section-header">
                <h2>Interaction Timeline</h2>
                <button data-create className="btn-primary" onClick={() => openModal('feedback')}>
                  <Plus size={16} /> Add Interaction
                </button>
              </div>
              <div className="timeline">
                {[...customerFeedback, ...answeredPoints].sort((a, b) => (b.date || '').localeCompare(a.date || '') || String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).map((f, i) => f.kind === 'discussion' ? (
                  <div key={f.id} className="timeline-item">
                    <div className="timeline-line" />
                    <div className="timeline-dot"><ListChecks size={16} /></div>
                    <div className="timeline-content">
                      <div className="timeline-header">
                        <span className="timeline-date">{formatDate(f.date)}</span>
                        <Badge value="Discussion point" size="small" variant="category" />
                      </div>
                      <h4>{f.title}</h4>
                      {!!f.customerResponse && <p><b>Customer response:</b> {String(f.customerResponse)}</p>}
                      {!!f.decision && <p><b>Decision:</b> {String(f.decision)}</p>}
                      <div className="timeline-footer">
                        <Badge value={f.status} size="small" />
                        <span className="timeline-owner"><Avatar name={String(f.raisedBy || f.owner || '')} size="xs" /> {String(f.raisedBy || f.owner || '')}</span>
                        <button className="timeline-action" onClick={() => openModal('discussion', f)}><Edit2 size={12} /> Edit</button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div key={f.id} className="timeline-item">
                    <div className="timeline-line" />
                    <div className="timeline-dot">
                      {f.sentiment === 'Positive' ? <CheckCircle2 size={16} /> :
                       f.sentiment === 'Critical' ? <AlertCircle size={16} /> :
                       f.sentiment === 'Concerned' ? <Clock size={16} /> :
                       <Circle size={16} />}
                    </div>
                    <div className="timeline-content">
                      <div className="timeline-header">
                        <span className="timeline-date">{formatDate(f.date)}</span>
                        <Badge value={f.category} size="small" variant="category" />
                      </div>
                      <h4>{f.title}</h4>
                      {f.description && <p>{f.description}</p>}
                      <AttachmentList attachments={f.attachments} />
                      <div className="timeline-footer">
                        <Badge value={f.sentiment||f.status} size="small" />
                        <span className="timeline-owner">
                          <Avatar name={f.owner || ''} size="xs" /> {f.owner}
                        </span>
                        <button className="timeline-action" onClick={() => openModal('feedback', f)}>
                          <Edit2 size={12} /> Edit
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {tab === 'Feedback' && (
            <section className="profile-section">
              <div className="section-header">
                <h2>Feedback History</h2>
                <div className="section-actions">
                  <select 
                    value={sentimentFilter} 
                    onChange={e => setSentimentFilter(e.target.value)}
                    className="filter-select"
                  >
                    <option value="All">All Sentiments</option>
                    <option value="Positive">Positive</option>
                    <option value="Neutral">Neutral</option>
                    <option value="Concerned">Concerned</option>
                    <option value="Critical">Critical</option>
                  </select>
                  <button data-create className="btn-primary" onClick={() => openModal('feedback')}>
                    <Plus size={16} /> Capture Feedback
                  </button>
                </div>
              </div>
              {renderFeedbackList(filterRecords(customerFeedback))}
            </section>
          )}

          {tab === 'Discussions' && (
            <section className="profile-section">
              <div className="section-header">
                <h2>Discussion Points</h2>
                <div className="section-actions">
                  <button data-create className="btn-primary" onClick={() => openModal('discussion')}>
                    <Plus size={16} /> Add Discussion Point
                  </button>
                </div>
              </div>
              <h3 className="discussion-heading">To raise ({pendingPoints.length})</h3>
              {renderDiscussionList(pendingPoints)}
              <h3 className="discussion-heading">Discussed ({answeredPoints.length})</h3>
              {renderDiscussionList(answeredPoints)}
            </section>
          )}

          {tab === 'Actions' && (
            <section className="profile-section">
              <div className="section-header">
                <h2>Actions & Commitments</h2>
                <div className="section-actions">
                  <button 
                    className={`view-toggle ${board ? '' : 'active'}`}
                    onClick={() => setBoard(false)}
                  >
                    List
                  </button>
                  <button 
                    className={`view-toggle ${board ? 'active' : ''}`}
                    onClick={() => setBoard(true)}
                  >
                    Board
                  </button>
                  <button data-create className="btn-primary" onClick={() => openModal('action')}>
                    <Plus size={16} /> Create Action
                  </button>
                </div>
              </div>
              {renderActionList(customerActions)}
            </section>
          )}

          {tab === 'Stakeholders' && (
            <section className="profile-section">
              <div className="section-header">
                <h2>Customer Stakeholders <span className="count-chip">{(selectedCustomer.stakeholder ? 1 : 0) + customerStakeholders.filter(s => !s.isPrimary).length + recordStakeholders.length}</span></h2>
                <button className="btn-secondary" onClick={() => openModal('customer', selectedCustomer)}>
                  <Plus size={16} /> Manage Stakeholders
                </button>
              </div>
              <div className="stakeholders-grid">
                {/* Primary Stakeholder */}
                {selectedCustomer.stakeholder && (
                  <div className="stakeholder-card primary">
                    <div className="stakeholder-badge">Primary</div>
                    <Avatar name={selectedCustomer.stakeholder} size="large" variant={0} />
                    <h3>{selectedCustomer.stakeholder}</h3>
                    <p>{selectedCustomer.stakeholderTitle as string}</p>
                    {[selectedCustomer.stakeholderFunction, selectedCustomer.stakeholderLocation].filter(Boolean).length > 0 && <p>{[selectedCustomer.stakeholderFunction, selectedCustomer.stakeholderLocation].filter(Boolean).map(String).join(' · ')}</p>}
                    <span className={`criticality-badge ${String(selectedCustomer.stakeholderCriticality || selectedCustomer.criticality || 'medium').toLowerCase()}`}>{String(selectedCustomer.stakeholderCriticality || selectedCustomer.criticality || 'medium')}</span>
                    {Array.isArray(selectedCustomer.stakeholderLeaders) && selectedCustomer.stakeholderLeaders.length > 0 && <p className="stakeholder-connects">GCC connects: {selectedCustomer.stakeholderLeaders.join(', ')}</p>}
                    {selectedCustomer.stakeholderEmail && (
                      <a href={`mailto:${selectedCustomer.stakeholderEmail}`} className="stakeholder-contact">
                        <Mail size={14} /> {selectedCustomer.stakeholderEmail as string}
                      </a>
                    )}
                  </div>
                )}
                {/* Additional Stakeholders (seed data) */}
                {customerStakeholders.filter(s => !s.isPrimary).map((s, i) => (
                  <div key={s.id} className="stakeholder-card">
                    <Avatar name={s.name} size="large" variant={i + 1} />
                    <h3>{s.name}</h3>
                    <p>{s.title}</p>
                    <span className={`criticality-badge ${s.criticality}`}>{s.criticality}</span>
                  </div>
                ))}
                {/* Additional Stakeholders (added via Customer modal) */}
                {recordStakeholders.map((s, i) => (
                  <div key={`rs-${i}`} className="stakeholder-card">
                    <Avatar name={s.name} size="large" variant={i + 2} />
                    <h3>{s.name}</h3>
                    <p>{s.title}</p>
                    {[s.function, s.location].filter(Boolean).length > 0 && <p>{[s.function, s.location].filter(Boolean).join(' · ')}</p>}
                    {s.leaders?.length ? <p className="stakeholder-connects">GCC connects: {s.leaders.join(', ')}</p> : null}
                    <span className={`criticality-badge ${s.criticality}`}>{s.criticality}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {tab === 'Analytics' && (
            <section className="profile-section">
              <h2>Customer Analytics</h2>
              <div className="analytics-grid">
                <div className="analytics-card">
                  <h3>Sentiment Trend</h3>
                  <p className="analytics-note">Feedback per month by sentiment</p>
                  <div className="chart-legend"><span><i className="legend-dot teal" /> Positive</span><span><i className="legend-dot gray" /> Neutral</span><span><i className="legend-dot amber" /> Concerned</span><span><i className="legend-dot rose" /> Critical</span></div>
                  <div className="chart-container small">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={getMonthlyFeedbackStats(customerFeedback)}>
                        <defs>
                          <linearGradient id="fillGreen" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#178b79" stopOpacity={0.3} />
                            <stop offset="100%" stopColor="#178b79" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid vertical={false} strokeDasharray="3 5" stroke="#e9eeed" />
                        <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8a969a' }} />
                        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8a969a' }} />
                        <Tooltip />
                        <Area type="monotone" dataKey="Positive" stroke="#148574" strokeWidth={2} fill="url(#fillGreen)" />
                        <Area type="monotone" dataKey="Neutral" stroke="#aebbbd" strokeWidth={2} fill="transparent" />
                        <Area type="monotone" dataKey="Concerned" stroke="#d7a353" strokeWidth={2} fill="transparent" />
                        <Area type="monotone" dataKey="Critical" stroke="#c9564a" strokeWidth={2} fill="transparent" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="analytics-card">
                  <h3>Feedback by Category</h3>
                  <p className="analytics-note">This customer only</p>
                  <div className="category-bars">
                    {(() => { const m = new Map<string, number>(); customerFeedback.forEach(f => m.set(String(f.category || 'General Feedback'), (m.get(String(f.category || 'General Feedback')) || 0) + 1)); return [...m].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count); })().map((c, _i, all) => (
                      <div key={c.category} className="category-bar">
                        <span className="category-label">{c.category}</span>
                        <div className="category-bar-track">
                          <div 
                            className="category-bar-fill" 
                            style={{ width: `${(c.count / Math.max(...all.map(x => x.count))) * 100}%` }}
                          />
                        </div>
                        <span className="category-count">{c.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="analytics-card">
                  <h3>Action Completion</h3>
                  <div className="completion-stats">
                    <div className="completion-stat">
                      <span className="completion-value">
                        {customerActions.length ? Math.round((customerActions.filter(a => a.status === 'Closed').length / customerActions.length) * 100) : 0}%
                      </span>
                      <span className="completion-label">Closure Rate</span>
                    </div>
                    <div className="completion-breakdown">
                      {['Open', 'In Progress', 'Delayed', 'Closed'].map(status => (
                        <div key={status} className="breakdown-item">
                          <span className={`breakdown-dot ${status.toLowerCase().replace(' ', '-')}`} />
                          <span>{status}</span>
                          <span className="breakdown-count">{customerActions.filter(a => a.status === status).length}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {tab === 'Brief' && (() => {
            const todayIso = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            const tracked = customerActions.filter(a => a.status !== 'Cancelled').map(a => ({ a, state: deadlineState(a, todayIso) }));
            const missed = tracked.filter(t => t.state === 'missed');
            const pending = tracked.filter(t => t.state === 'pending');
            const met = tracked.filter(t => t.state === 'met');
            const ordered = [...missed.sort((x, y) => String(x.a.due || '').localeCompare(String(y.a.due || ''))), ...pending.sort((x, y) => String(x.a.due || '9999').localeCompare(String(y.a.due || '9999'))), ...met.sort((x, y) => String(y.a.closedAt || y.a.version || '').localeCompare(String(x.a.closedAt || x.a.version || '')))];
            const deadlineLabel = ({ a, state }: { a: RecordItem; state: string }) => {
              if (a.status === 'Closed') return state === 'met' ? `Delivered${isValidDate(a.due) ? ` · due ${formatShortDate(a.due)}` : ''}` : `Closed late · due ${formatShortDate(a.due)}`;
              if (a.status === 'Delayed') return `Marked delayed${isValidDate(a.due) ? ` · due ${formatShortDate(a.due)}` : ''}`;
              if (state === 'missed') return `Overdue since ${formatShortDate(a.due)}`;
              if (!isValidDate(a.due)) return `${a.status || 'Open'} · no due date`;
              const days = Math.round((Date.parse(String(a.due)) - Date.parse(todayIso)) / 86400000);
              return `${a.status === 'In Progress' ? 'In progress' : 'Open'} · ${days === 0 ? 'due today' : `due in ${days} day${days === 1 ? '' : 's'}`}`;
            };
            const openIssues = rows.filter(r => r.customerId === selectedCustomer.id && ((r.kind === 'escalation' && !['Resolved', 'Closed'].includes(String(r.status))) || (r.kind === 'feedback' && r.sentiment === 'Critical' && !customerActions.some(a => a.feedbackId === r.id && a.status === 'Closed'))));
            const stageOf = (d: RecordItem) => discussionStage(d, !!followUpFor(d));
            const summary = briefSummary[selectedCustomer.id];
            const concerns = customerFeedback.filter(f => f.concerns || f.sentiment === 'Concerned' || f.sentiment === 'Critical');
            const appreciations = customerFeedback.filter(f => f.appreciation || f.category === 'Appreciation');
            return (
            <section className="customer-brief brief-dashboard">
              <div className="brief-header">
                <div>
                  <span className="brief-label">CUSTOMER BRIEF · MEETING PREPARATION</span>
                  <h2>Ready for Your Next Conversation</h2>
                </div>
                <div className="brief-actions">
                  <button className="btn-secondary" onClick={() => window.print()}>
                    <Download size={16} /> Print / Save PDF
                  </button>
                  <button data-create className="btn-primary" onClick={() => openModal('meeting')}>
                    <CalendarDays size={16} /> Schedule Meeting
                  </button>
                </div>
              </div>

              {/* Customer overview and indicators */}
              <div className="bd-hero">
                <div className="bd-customer">
                  <Avatar name={selectedCustomer.title} size="large" variant={0} />
                  <div>
                    <h3>{selectedCustomer.title}</h3>
                    <p>{[selectedCustomer.stakeholder, selectedCustomer.owner].filter(Boolean).join(' · ')}</p>
                    <div className="brief-meta">
                      <Badge value={selectedCustomer.sentiment} />
                      <span>Last interaction: {getRelativeTime(selectedCustomer.lastInteraction as string)}</span>
                    </div>
                    <p className="bd-next"><CalendarDays size={14} /> {nextMeeting ? <>Next meeting: <b>{nextMeeting.title}</b> · {formatShortDate(nextMeeting.date)}{nextMeeting.time ? ` ${String(nextMeeting.time)}` : ''}</> : 'No upcoming meeting scheduled'}</p>
                  </div>
                </div>
                <div className="bd-kpis">
                  <div className="bd-kpi red"><span>{missed.length}</span><small>Overdue / missed</small></div>
                  <div className="bd-kpi amber"><span>{pending.length}</span><small>In progress</small></div>
                  <div className="bd-kpi green"><span>{met.length}</span><small>Delivered</small></div>
                  <div className="bd-kpi blue"><span>{pendingPoints.length}</span><small>Points to raise</small></div>
                </div>
              </div>

              {(missed.length > 0 || openIssues.length > 0) && (
                <div className="bd-alert" role="status">
                  <AlertCircle size={18} />
                  <div>
                    <strong>Needs attention before this meeting</strong>
                    <span>{[missed.length ? `${missed.length} overdue or late commitment${missed.length === 1 ? '' : 's'}` : '', openIssues.length ? `${openIssues.length} unresolved critical issue${openIssues.length === 1 ? '' : 's'}: ${openIssues.slice(0, 2).map(r => r.title).join('; ')}` : ''].filter(Boolean).join(' · ')}</span>
                  </div>
                </div>
              )}

              {/* AI executive summary */}
              <div className="bd-card bd-ai">
                <div className="bd-card-head">
                  <h3><Sparkles size={18} /> Executive Summary</h3>
                  <span className="bd-ai-actions">
                    {summary && summary !== 'loading' && <span className={`bd-source ${summary.source}`}>{summary.source === 'ai' ? 'AI-generated' : 'Automatic summary'}</span>}
                    <button type="button" className="chip-btn" disabled={summary === 'loading'} onClick={() => void loadBriefSummary(selectedCustomer.id)}><RefreshCw size={13} /> {summary === 'loading' ? 'Writing…' : 'Regenerate'}</button>
                  </span>
                </div>
                {summary === 'loading' || !summary ? <div className="bd-skeleton" aria-label="Writing summary"><span /><span /><span /></div> : <p className="bd-summary">{summary.text}</p>}
              </div>

              <div className="bd-grid">
                {/* Deadlines and commitments */}
                <div className="bd-card bd-wide">
                  <div className="bd-card-head">
                    <h3><ListTodo size={18} /> Commitments &amp; Deadlines</h3>
                    <span className="bd-legend"><i className="green" /> Met <i className="amber" /> Upcoming / in progress <i className="red" /> Missed / overdue</span>
                  </div>
                  {tracked.length > 0 && <div className="bd-bar" aria-hidden="true">{[['red', missed.length], ['amber', pending.length], ['green', met.length]].map(([c, n]) => Number(n) > 0 && <span key={String(c)} className={String(c)} style={{ flex: Number(n) }} />)}</div>}
                  {ordered.length ? (
                    <div className="bd-deadlines">
                      {ordered.map(t => (
                        <button type="button" key={t.a.id} className={`bd-deadline ${t.state === 'met' ? 'green' : t.state === 'missed' ? 'red' : 'amber'}`} onClick={() => openModal('action', t.a)}>
                          <span className="bd-dot" aria-hidden="true" />
                          <span className="bd-deadline-main"><strong>{t.a.title}</strong><small>{t.a.owner || 'Unassigned'}{t.a.priority ? ` · ${t.a.priority}` : ''}</small></span>
                          <span className="bd-deadline-state">{deadlineLabel(t)}</span>
                        </button>
                      ))}
                    </div>
                  ) : <p className="brief-empty">No commitments recorded for this customer yet.</p>}
                </div>

                {/* Discussion points to raise */}
                <div className="bd-card">
                  <div className="bd-card-head">
                    <h3><ListChecks size={18} /> Key Discussion Points ({pendingPoints.length})</h3>
                    <button type="button" data-create className="chip-btn" onClick={() => openModal('discussion')}><Plus size={13} /> Add</button>
                  </div>
                  {pendingPoints.length ? (
                    <div className="brief-checklist">
                      {pendingPoints.map(d => (
                        <div key={d.id} className="checklist-item discussion-check">
                          <span className={`bd-stage-dot s${STAGES.indexOf(stageOf(d))}`} aria-hidden="true" />
                          <span><strong>{d.title}</strong><small>{d.customerRepresentative ? `With ${String(d.customerRepresentative)} · ` : ''}{pointTarget(d)} · {stageOf(d)}</small></span>
                          <button type="button" className="chip-btn" onClick={() => openModal('discussion', d)}>Record outcome</button>
                        </div>
                      ))}
                    </div>
                  ) : <p className="brief-empty">No pending discussion points.</p>}
                </div>

                {/* Previous responses */}
                <div className="bd-card">
                  <div className="bd-card-head"><h3><MessagesSquare size={18} /> Previous Customer Responses</h3></div>
                  {answeredPoints.length ? renderDiscussionList(answeredPoints.slice(0, 5)) : <p className="brief-empty">No responses recorded yet.</p>}
                </div>

                {/* Key Feedback History */}
                <div className="bd-card">
                  <div className="bd-card-head"><h3><MessageSquareText size={18} /> Key Feedback Received</h3></div>
                  {customerFeedback.length ? (
                    <div className="brief-list">
                      {customerFeedback.slice(0,5).map(f => (
                        <div key={f.id} className={`brief-item bd-feedback ${String(f.sentiment || 'neutral').toLowerCase()}`}>
                          <div className="brief-item-main"><strong>{f.title}</strong><span className="brief-item-date">{f.customerRepresentative ? `${String(f.customerRepresentative)} · ` : ''}{formatShortDate(f.date)}</span></div>
                          {[['Summary',f.description],['Suggestion',f.suggestions],['Expectation',f.expectations],['Action needed',f.immediateAction]].filter(([,v])=>v).map(([k,v])=><p key={String(k)} className="brief-item-owner"><b>{String(k)}:</b> {String(v)}</p>)}
                        </div>
                      ))}
                    </div>
                  ) : <p className="brief-empty">No feedback recorded yet.</p>}
                </div>

                {/* Concerns and appreciation */}
                <div className="bd-card">
                  <div className="bd-card-head"><h3><AlertCircle size={18} /> Key Concerns</h3></div>
                  {concerns.length ? (
                    <div className="brief-list">
                      {concerns.slice(0, 5).map(f => (
                        <div key={f.id} className="brief-item concern">
                          <strong>{String(f.concerns||f.title)}</strong>
                          <span className="brief-item-date">{formatShortDate(f.date)}</span>
                        </div>
                      ))}
                    </div>
                  ) : <p className="brief-empty">No concerns recorded in the available feedback.</p>}
                  <div className="bd-card-head bd-sub"><h3><Star size={18} /> Recent Appreciations</h3></div>
                  {appreciations.length ? (
                    <div className="brief-list">
                      {appreciations.slice(0, 3).map(f => (
                        <div key={f.id} className="brief-item appreciation">
                          <strong>{String(f.appreciation||f.title)}</strong>
                          <span className="brief-item-date">{formatShortDate(f.date)}</span>
                        </div>
                      ))}
                    </div>
                  ) : <p className="brief-empty">No recent appreciations recorded.</p>}
                </div>

                {/* Recent Interactions and sentiment */}
                <div className="bd-card">
                  <div className="bd-card-head"><h3><MessagesSquare size={18} /> Last 5 Interactions</h3></div>
                  <div className="brief-timeline">
                    {recentInteractions(rows,selectedCustomer.id).map(f => (
                      <div key={f.id} className="brief-timeline-item">
                        <span className="brief-timeline-date">{formatShortDate(f.date)}</span>
                        <span className="brief-timeline-title">{f.title} · {f.kind === 'discussion' ? 'discussion point' : f.kind}</span>
                        <Badge value={f.sentiment||f.status} size="small" />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bd-card">
                  <div className="bd-card-head"><h3><Activity size={18} /> Customer Sentiment Trend</h3></div>
                  {customerFeedback.length ? (
                    <ol className="sentiment-trail" aria-label="Sentiment, oldest to newest">
                      {customerFeedback.slice(0,5).reverse().map(f => (
                        <li key={f.id} className={`trail-step ${(f.sentiment||'none').toLowerCase()}`}>
                          <span className="trail-dot" aria-hidden="true" />
                          <span className="trail-date">{formatShortDate(f.date)}</span>
                          <span className="trail-sentiment">{f.sentiment||'Not recorded'}</span>
                          <span className="trail-title" title={f.title}>{f.title}</span>
                        </li>
                      ))}
                    </ol>
                  ) : <p className="brief-empty">No sentiment history recorded yet.</p>}
                </div>
              </div>

              {/* Meeting tracker: discussion points by stage */}
              <div className="bd-card bd-tracker-card">
                <div className="bd-card-head">
                  <h3><CheckSquare size={18} /> Meeting Tracker</h3>
                  <span className="bd-hint">Move each point along as the meeting goes. Stages after "Raised" ask for the customer's response first.</span>
                </div>
                {customerDiscussions.length ? (
                  <div className="bd-tracker">
                    {STAGES.map((stage, si) => {
                      const items = customerDiscussions.filter(d => stageOf(d) === stage);
                      return (
                        <div key={stage} className={`bd-col s${si}`}>
                          <div className="bd-col-head"><span>{stage}</span><b>{items.length}</b></div>
                          {items.map(d => (
                            <div key={d.id} className="bd-point">
                              <button type="button" className="bd-point-title" onClick={() => openModal('discussion', d)}>{d.title}</button>
                              {!!(d.customerResponse || d.decision) && <small>{String(d.customerResponse || d.decision).slice(0, 90)}</small>}
                              {followUpFor(d) && <small className="bd-point-action"><ListTodo size={11} /> {followUpFor(d)!.owner} · {followUpFor(d)!.status}</small>}
                              <select aria-label={`Stage for ${d.title}`} value={stage} disabled={busy} onChange={e => void moveDiscussionStage(d, e.target.value)} className="bd-stage-select">
                                {STAGES.map(s => <option key={s} value={s}>{s}</option>)}
                              </select>
                            </div>
                          ))}
                          {!items.length && <p className="bd-col-empty">—</p>}
                        </div>
                      );
                    })}
                  </div>
                ) : <p className="brief-empty">Add discussion points to track them through the meeting.</p>}
              </div>

              {/* Meeting Preparation Checklist */}
              <div className="bd-card checklist-section">
                <div className="bd-card-head"><h3><CheckSquare size={18} /> Meeting Preparation Checklist</h3></div>
                <div className="brief-checklist">
                  {acknowledgementPoints(rows,selectedCustomer.id).map((item, i) => (
                    <label key={i} className="checklist-item">
                      <input type="checkbox" checked={!!briefTicks[selectedCustomer.id+'|'+item]} onChange={()=>toggleBriefTick(selectedCustomer.id+'|'+item)} />
                      <span>{item}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="brief-footer">
                <ShieldCheck size={14} />
                <span>{summary && summary !== 'loading' && summary.source === 'ai' ? 'Executive summary written by AI from non-restricted records · everything else comes straight from your workspace data' : 'Generated from your workspace data'}</span>
              </div>
            </section>
            );
          })()}
        </div>
      </>
    );
  };

  // ============================================================================
  // MAIN RENDER
  // ============================================================================

  return (
    <div className={`app ${collapsed ? 'collapsed' : ''} ${!sample && member?.role === 'action_owner' ? 'read-only-role' : ''}`}>
      {/* Sidebar */}
      <aside className="sidebar">
        <a className="brand" href="/">
          W<span>WELSPUN<small>GLOBAL CAPABILITY CENTER</small></span>
        </a>
        
        <div className="nav-caption">Workspace</div>
        
        <nav>
          {navigation.map(([label, Icon]) => (
            <button
              key={label}
              title={label}
              onClick={() => navigateTo(label)}
              className={page === label ? 'active' : ''}
            >
              <Icon size={18} />
              <span>{label}</span>
              {label === 'Action Tracker' && openActions.length > 0 && (
                <em>{openActions.length}</em>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button onClick={() => navigateTo('Administration')} className={page === 'Administration' ? 'active' : ''}>
            <Settings size={18} />
            <span>Settings</span>
          </button>

        </div>
      </aside>

      {/* Main Content */}
      <div className="main">
        {/* Top Bar */}
        <header className="topbar">
          <div className="breadcrumb">
            <button aria-label="Toggle sidebar" onClick={() => setCollapsed(!collapsed)}>
              <PanelLeftClose size={18} />
            </button>
            <span>Workspace</span>
            <span>/</span>
            <strong>{page === 'Administration' ? 'Settings' : page}</strong>
            {selectedCustomer && (
              <>
                <span>/</span>
                <strong>{selectedCustomer.title}</strong>
              </>
            )}
          </div>
          
          <div className="header-tools">
            <label className="global-search">
              <Search size={16} />
              <input
                aria-label="Search workspace"
                placeholder="Search customers, feedback, actions..."
                value={query}
                onChange={e => {
                  setQuery(e.target.value);
                  if (e.target.value) {
                    setSelected(null);
                    setPage('Search');
                  }
                }}
              />
              <kbd suppressHydrationWarning>{typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd>
            </label>
            
            <button data-create className="quick-add" onClick={() => openModal('feedback')}>
              <Plus size={16} />
            </button>
            
            <button 
              className="bell" 
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
              onClick={() => navigateTo('Notifications')}
            >
              <Bell size={19} />
              {unreadCount > 0 && <i className="bell-count">{unreadCount > 9 ? '9+' : unreadCount}</i>}
            </button>
            
            <span className="divider" />
            <div className="account-menu">
              <button type="button" className="account-trigger" aria-haspopup="menu" aria-expanded={accountOpen} onClick={() => setAccountOpen(o => !o)}>
                <Avatar name={userName} size="small" />
                <ChevronDown size={14} />
              </button>
              {accountOpen && (
                <>
                  <div className="account-backdrop" onClick={() => setAccountOpen(false)} />
                  <div className="account-dropdown" role="menu">
                    <div className="account-id">
                      <strong>{userName}</strong>
                      <small>{userEmail}</small>
                      {member?.role && <span className="account-role">{roleLabel(member.role)}</span>}
                    </div>
                    {signedIn && <a role="menuitem" href="/account"><ShieldCheck size={15} /> Change password</a>}
                    <SignOut localLogin={localLogin} />
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main>
          {/* Banner only when it carries information: demo data, or an empty workspace an admin can fill */}
          {(sample || rows.some(r => r.fictional) || (loaded && !rows.length && member?.role === 'admin')) && <div className="demo-banner">
            <span>
              <span className="live-dot" />
              {sample || rows.some(r => r.fictional) ? 'Fictional demo workspace' : 'Private workspace'}
              <span className="banner-detail">
                · {sample ? 'Explore with illustrative data' : 'Shared with authorized workspace members'}
              </span>
            </span>
            {!signedIn ? (
              <a href="/signin-with-chatgpt?return_to=%2F" target="_top">
                Sign in to save your work <ArrowRight size={13} />
              </a>
            ) : !rows.length && member?.role === 'admin' ? (
              <button disabled={busy || !loaded} onClick={seedDemoData}>
                Load fictional demo data
              </button>
            ) : (
              <span className="banner-detail">Welspun GCC</span>
            )}
          </div>}

          {!loaded ? (
            <div className="loading-state">
              <Skeleton variant="card" count={4} />
            </div>
          ) : (
            <>
              {/* ============================================ */}
              {/* OVERVIEW / DASHBOARD PAGE */}
              {/* ============================================ */}
              {page === 'Overview' && (
                <>
                  <div className="page-header">
                    <div className="page-header-content">
                      <span className="eyebrow">YOUR RELATIONSHIPS, IN FOCUS</span>
                      <div className="page-header-row">
                        <div>
                          <h1>{getCurrentGreeting()}, {userName === 'Executive' ? 'Executive' : userName.split(' ')[0]}<span className="greeting-dot">.</span></h1>
                          <p>Here's what is happening across your customer relationships.</p>
                        </div>
                        <div className="page-header-actions">
                          <span className="date-pill">
                            <CalendarDays size={15} /> {new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })}
                          </span>
                          <button data-create className="btn-primary" onClick={() => openModal('feedback')}>
                            <Plus size={17} /> Capture Feedback
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* KPI Stats */}
                  <div className="section-label">
                    <h2>Relationship Pulse</h2>
                    <span><span className="live-dot" /> Live workspace overview</span>
                  </div>

                  <div className="stats-grid">
                    <StatCard
                      label="Active Customers"
                      value={metrics.totalCustomers}
                      icon={Building2}
                      trendLabel="Across GCC"
                      onClick={() => navigateTo('Customer 360°')}
                    />
                    <StatCard
                      label="Customer Interactions"
                      value={metrics.totalInteractions}
                      icon={MessagesSquare}
                      trendLabel="Total recorded"
                      onClick={() => navigateTo('Feedback Hub')}
                    />
                    <StatCard
                      label="Open Commitments"
                      value={metrics.openCommitments}
                      icon={ListTodo}
                      trendLabel={`${metrics.overdueCommitments} overdue`}
                      status={metrics.overdueCommitments > 0 ? 'warning' : 'default'}
                      onClick={() => navigateTo('Action Tracker')}
                    />
                    <StatCard
                      label="Positive Feedback"
                      value={`${metrics.positiveRate}%`}
                      icon={Activity}
                      trend={metrics.positiveRate === 0 ? 'neutral' : metrics.positiveRate >= 50 ? 'up' : 'down'}
                      trendLabel={metrics.positiveRate === 0 ? 'No positive feedback yet' : 'of all feedback'}
                      status={metrics.positiveRate >= 60 ? 'success' : 'default'}
                      onClick={() => { navigateTo('Feedback Hub'); setFilter('Positive'); }}
                    />
                  </div>

                  {/* Dashboard Grid */}
                  <div className="dashboard-grid">
                    {/* Sentiment Chart */}
                    <section className="card sentiment-card">
                      <div className="card-header">
                        <div>
                          <h2>Customer Sentiment</h2>
                          <p>How your relationships feel over time</p>
                        </div>
                        <span className="soft-pill">Last 6 months</span>
                      </div>
                      <div className="chart-legend">
                        <span><i className="legend-dot teal" /> Positive</span>
                        <span><i className="legend-dot amber" /> Concerned</span>
                        <span><i className="legend-dot gray" /> Neutral</span>
                      </div>
                      <div className="chart-container">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={sentimentChartData} margin={{ top: 10, right: 15, left: -25, bottom: 0 }}>
                            <defs>
                              <linearGradient id="fillPositive" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#178b79" stopOpacity={0.2} />
                                <stop offset="100%" stopColor="#178b79" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid vertical={false} strokeDasharray="3 5" stroke="#e9eeed" />
                            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8a969a' }} />
                            <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8a969a' }} />
                            <Tooltip />
                            <Area type="monotone" dataKey="Positive" stroke="#148574" strokeWidth={2.5} fill="url(#fillPositive)" />
                            <Area type="monotone" dataKey="Concerned" stroke="#d7a353" strokeWidth={2} fill="transparent" />
                            <Area type="monotone" dataKey="Neutral" stroke="#aebbbd" strokeWidth={2} fill="transparent" />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="card-footer">
                        <ShieldCheck size={14} />
                        Based on recorded feedback, never inferred.
                        <button className="text-btn" onClick={() => navigateTo('Analytics & Insights')}>
                          Explore insights <ArrowRight size={14} />
                        </button>
                      </div>
                    </section>

                    {/* Relationship Intelligence */}
                    <section className="intelligence-card">
                      <div className="intelligence-header">
                        <span className="spark-icon"><Sparkles size={18} /></span>
                        <span>
                          Relationship Intelligence
                          <small>THE SIGNAL BEHIND THE NUMBERS</small>
                        </span>
                      </div>

                      <button className="insight-item" onClick={() => { navigateTo('Action Tracker'); setFilter('Overdue'); }}>
                        <span className="insight-icon amber"><Clock size={17} /></span>
                        <div>
                          <strong>{metrics.overdueCommitments} commitment{metrics.overdueCommitments !== 1 ? 's' : ''} need attention</strong>
                          <p>Overdue actions can impact trust. Close the loop with your customers.</p>
                          <span className="insight-link">Review commitments <ArrowRight size={13} /></span>
                        </div>
                      </button>

                      <button className="insight-item" onClick={() => { navigateTo('Customer 360°'); setFilter('Critical'); }}>
                        <span className="insight-icon rose"><TriangleAlert size={17} /></span>
                        <div>
                          <strong>{metrics.criticalRelationships} relationship{metrics.criticalRelationships !== 1 ? 's' : ''} at critical sentiment</strong>
                          <p>Prioritize leadership check-ins and align on recovery plans.</p>
                          <span className="insight-link">View relationships <ArrowRight size={13} /></span>
                        </div>
                      </button>

                      {metrics.concernedRelationships > 0 && (
                        <button className="insight-item" onClick={() => { navigateTo('Customer 360°'); setFilter('Concerned'); }}>
                          <span className="insight-icon blue"><Activity size={17} /></span>
                          <div>
                            <strong>{metrics.concernedRelationships} relationship{metrics.concernedRelationships !== 1 ? 's' : ''} showing concern</strong>
                            <p>Monitor these relationships to prevent escalation.</p>
                            <span className="insight-link">View details <ArrowRight size={13} /></span>
                          </div>
                        </button>
                      )}

                      <div className="intelligence-footer">
                        <span className="live-dot" /> Rule-based insights · From your workspace data
                      </div>
                    </section>
                  </div>

                  {/* Lower Grid */}
                  <div className="lower-grid">
                    {/* Relationships to Watch */}
                    <section className="card">
                      <div className="card-header">
                        <div>
                          <h2>
                            Relationships to Watch
                            <span className="count-badge">{allCustomers.filter(c => ['Concerned', 'Critical'].includes(c.sentiment || '')).length}</span>
                          </h2>
                          <p>A little attention today. Stronger relationships tomorrow.</p>
                        </div>
                        <button className="text-btn" onClick={() => navigateTo('Customer 360°')}>
                          All customers <ArrowRight size={14} />
                        </button>
                      </div>
                      {renderCustomerTable(allCustomers.filter(c => ['Concerned', 'Critical'].includes(c.sentiment || '')))}
                    </section>

                    {/* Upcoming Meetings */}
                    <section className="card meetings-widget">
                      <div className="card-header">
                        <h2>On the Horizon</h2>
                        <CalendarDays size={17} />
                      </div>
                      {upcomingMeetings.length === 0 && (
                        <div className="widget-empty">
                          <p>No upcoming meetings scheduled.</p>
                          <button data-create type="button" className="btn-secondary" onClick={() => openModal('meeting')}>
                            <CalendarDays size={14} /> Schedule a meeting
                          </button>
                        </div>
                      )}
                      {upcomingMeetings.slice(0, 4).map(m => (
                        <button
                          key={m.id}
                          className="meeting-preview"
                          onClick={() => { openCustomerProfile(m.customerId!); setTab('Brief'); }}
                        >
                          <div className="meeting-preview-date">
                            <small>{m.date ? new Date(m.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short' }).toUpperCase() : ''}</small>
                            <b>{m.date?.slice(8)}</b>
                          </div>
                          <span>
                            <strong>{getCustomerName(m.customerId)}</strong>
                            <small>{m.title}</small>
                            <span className="meeting-brief-link">
                              Open customer brief <ArrowUpRight size={12} />
                            </span>
                          </span>
                        </button>
                      ))}
                      <button className="widget-footer" onClick={() => navigateTo('Calendar')}>
                        View calendar <ArrowRight size={14} />
                      </button>
                    </section>
                  </div>

                  <div className="bottom-note">
                    <ShieldCheck size={14} />
                    Built on every conversation. Ready for the next one.
                    <span>One customer. One memory. One GCC view.</span>
                  </div>
                </>
              )}

              {/* ============================================ */}
              {/* CUSTOMER 360° PAGE */}
              {/* ============================================ */}
              {page === 'Customer 360°' && (
                selectedCustomer ? (
                  renderCustomerProfile()
                ) : (
                  <>
                    <div className="page-header">
                      <div className="page-header-content">
                        <span className="eyebrow">CUSTOMER RELATIONSHIP INTELLIGENCE</span>
                        <div className="page-header-row">
                          <div>
                            <h1>Customer 360°</h1>
                            <p>Every conversation connected. Every commitment accounted for.</p>
                          </div>
                          <button data-create className="btn-primary" onClick={() => openModal('customer')}>
                            <Plus size={16} /> Add Customer
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Filters */}
                    <div className="filters-bar">
                      <div className="search-filter">
                        <Search size={16} />
                        <input
                          placeholder="Search customers, owners, locations..."
                          value={query}
                          onChange={e => setQuery(e.target.value)}
                        />
                      </div>
                      <select value={filter} onChange={e => setFilter(e.target.value)} className="filter-select">
                        <option value="All">All Sentiments</option>
                        <option value="Positive">Positive</option>
                        <option value="Neutral">Neutral</option>
                        <option value="Concerned">Concerned</option>
                        <option value="Critical">Critical</option>
                      </select>
                      <div className="view-toggles">
                        <button 
                          className={`view-toggle ${viewMode === 'table' ? 'active' : ''}`}
                          onClick={() => setViewMode('table')}
                        >
                          <BarChart3 size={16} /> Table
                        </button>
                        <button 
                          className={`view-toggle ${viewMode === 'card' ? 'active' : ''}`}
                          onClick={() => setViewMode('card')}
                        >
                          <Grip size={16} /> Cards
                        </button>
                      </div>
                      <span className="filter-count">
                        {filterRecords(allCustomers).length} customer{filterRecords(allCustomers).length === 1 ? '' : 's'}
                      </span>
                    </div>

                    <section className="card">
                      {viewMode === 'table' 
                        ? renderCustomerTable(filterRecords(allCustomers))
                        : renderCustomerCards(filterRecords(allCustomers))
                      }
                    </section>
                  </>
                )
              )}

              {/* ============================================ */}
              {/* ACTION TRACKER PAGE */}
              {/* ============================================ */}
              {page === 'Action Tracker' && (
                <>
                  <div className="page-header">
                    <div className="page-header-content">
                      <span className="eyebrow">COMMITMENT MANAGEMENT</span>
                      <div className="page-header-row">
                        <div>
                          <h1>Action Tracker</h1>
                          <p>Track commitments, ensure accountability, build trust.</p>
                        </div>
                        <button data-create className="btn-primary" onClick={() => openModal('action')}>
                          <Plus size={16} /> Create Action
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Quick Stats */}
                  <div className="quick-stats">
                    <button 
                      className={`quick-stat ${filter === 'All' ? 'active' : ''}`}
                      onClick={() => setFilter('All')}
                    >
                      <span className="quick-stat-value">{allActions.length}</span>
                      <span className="quick-stat-label">Total</span>
                    </button>
                    <button 
                      className={`quick-stat ${filter === 'Open' ? 'active' : ''}`}
                      onClick={() => setFilter('Open')}
                    >
                      <span className="quick-stat-value">{allActions.filter(a => a.status === 'Open').length}</span>
                      <span className="quick-stat-label">Open</span>
                    </button>
                    <button 
                      className={`quick-stat ${filter === 'In Progress' ? 'active' : ''}`}
                      onClick={() => setFilter('In Progress')}
                    >
                      <span className="quick-stat-value">{allActions.filter(a => a.status === 'In Progress').length}</span>
                      <span className="quick-stat-label">In Progress</span>
                    </button>
                    <button 
                      className={`quick-stat warning ${filter === 'Overdue' ? 'active' : ''}`}
                      onClick={() => setFilter('Overdue')}
                    >
                      <span className="quick-stat-value">{overdueActions.length}</span>
                      <span className="quick-stat-label">Overdue</span>
                    </button>
                    <button 
                      className={`quick-stat success ${filter === 'Closed' ? 'active' : ''}`}
                      onClick={() => setFilter('Closed')}
                    >
                      <span className="quick-stat-value">{allActions.filter(a => a.status === 'Closed').length}</span>
                      <span className="quick-stat-label">Closed</span>
                    </button>
                  </div>

                  {/* Filters */}
                  <div className="filters-bar">
                    <div className="search-filter">
                      <Search size={16} />
                      <input
                        placeholder="Search actions, owners, customers..."
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                      />
                    </div>
                    <select value={filter} onChange={e => setFilter(e.target.value)} className="filter-select">
                      <option value="All">All Status</option>
                      <option value="Open">Open</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Delayed">Delayed</option>
                      <option value="Overdue">Overdue</option>
                      <option value="Closed">Closed</option>
                    </select>
                    <div className="view-toggles">
                      <button 
                        className={`view-toggle ${!board ? 'active' : ''}`}
                        onClick={() => setBoard(false)}
                      >
                        List
                      </button>
                      <button 
                        className={`view-toggle ${board ? 'active' : ''}`}
                        onClick={() => setBoard(true)}
                      >
                        Board
                      </button>
                    </div>
                  </div>

                  <section className="card">
                    {renderActionList(filterRecords(allActions))}
                  </section>
                </>
              )}

              {/* ============================================ */}
              {/* FEEDBACK HUB PAGE */}
              {/* ============================================ */}
              {page === 'Feedback Hub' && (
                <>
                  <div className="page-header">
                    <div className="page-header-content">
                      <span className="eyebrow">RELATIONSHIP MEMORY</span>
                      <div className="page-header-row">
                        <div>
                          <h1>Feedback Hub</h1>
                          <p>Every conversation captured. Every insight preserved.</p>
                        </div>
                        <button data-create className="btn-primary" onClick={() => openModal('feedback')}>
                          <Plus size={16} /> Capture Feedback
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Filters */}
                  <div className="filters-bar">
                    <div className="search-filter">
                      <Search size={16} />
                      <input
                        placeholder="Search feedback..."
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                      />
                    </div>
                    <select value={filter} onChange={e => setFilter(e.target.value)} className="filter-select">
                      <option value="All">All Categories</option>
                      {feedbackCategories.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <select value={sentimentFilter} onChange={e => setSentimentFilter(e.target.value)} className="filter-select">
                      <option value="All">All Sentiments</option>
                      <option value="Positive">Positive</option>
                      <option value="Neutral">Neutral</option>
                      <option value="Concerned">Concerned</option>
                      <option value="Critical">Critical</option>
                    </select>
                    <span className="filter-count">
                      {filterRecords(allFeedback).length} records
                    </span>
                  </div>

                  {renderFeedbackList(filterRecords(allFeedback))}
                </>
              )}

              {/* ============================================ */}
              {/* MEETINGS & CALENDAR PAGES */}
              {/* ============================================ */}
              {(page === 'Meetings & Interactions' || page === 'Calendar') && (
                <>
                  <div className="page-header">
                    <div className="page-header-content">
                      <span className="eyebrow">MEETING MANAGEMENT</span>
                      <div className="page-header-row">
                        <div>
                          <h1>{page}</h1>
                          <p>{page === 'Calendar' ? 'See every customer meeting at a glance.' : 'Schedule, prepare, and follow up on customer meetings.'}</p>
                        </div>
                        <button data-create className="btn-primary" onClick={() => openModal('meeting')}>
                          <Plus size={16} /> Schedule Meeting
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Filters */}
                  <div className="filters-bar">
                    <div className="search-filter">
                      <Search size={16} />
                      <input
                        placeholder="Search meetings..."
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                      />
                    </div>
                    <select value={filter} onChange={e => setFilter(e.target.value)} className="filter-select">
                      <option value="All">All Status</option>
                      <option value="Scheduled">Scheduled</option>
                      <option value="Completed">Completed</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </div>

                  {page === 'Calendar' ? (() => {
                    const first = new Date(calMonth.getFullYear(), calMonth.getMonth(), 1);
                    const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
                    const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
                    const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                    const todayKey = key(new Date());
                    const byDay = new Map<string, RecordItem[]>();
                    for (const m of filterRecords(allMeetings)) if (m.date) byDay.set(m.date, [...(byDay.get(m.date) || []), m]);
                    const monthCount = filterRecords(allMeetings).filter(m => m.date?.startsWith(key(first).slice(0, 7))).length;
                    return (
                      <section className="card calendar-card">
                        <div className="calendar-toolbar">
                          <div className="calendar-title">
                            <h2>{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2>
                            <span>{monthCount} meeting{monthCount === 1 ? '' : 's'}</span>
                          </div>
                          <div className="calendar-nav">
                            <button className="chip-btn" aria-label="Previous month" onClick={() => setCalMonth(new Date(first.getFullYear(), first.getMonth() - 1, 1))}><ChevronLeft size={16} /></button>
                            <button className="chip-btn" onClick={() => { const n = new Date(); setCalMonth(new Date(n.getFullYear(), n.getMonth(), 1)); }}>Today</button>
                            <button className="chip-btn" aria-label="Next month" onClick={() => setCalMonth(new Date(first.getFullYear(), first.getMonth() + 1, 1))}><ChevronRight size={16} /></button>
                          </div>
                        </div>
                        <div className="calendar-grid" role="grid">
                          {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => <div key={d} className="calendar-dow" role="columnheader">{d}</div>)}
                          {days.map(d => {
                            const k = key(d); const items = byDay.get(k) || [];
                            return (
                              <div key={k} role="gridcell" className={`calendar-day${d.getMonth() !== first.getMonth() ? ' outside' : ''}${k === todayKey ? ' today' : ''}`}>
                                <span className="calendar-date">{d.getDate()}</span>
                                {items.slice(0, 3).map(m => (
                                  <button key={m.id} className={`calendar-event ${String(m.status || 'Scheduled').toLowerCase()}${m.status === 'Scheduled' && k < todayKey ? ' overdue' : ''}`} title={`${m.title} — ${getCustomerName(m.customerId)}`} onClick={() => openModal('meeting', m)}>
                                    {m.time && <b>{m.time}</b>} {m.title}
                                  </button>
                                ))}
                                {items.length > 3 && <span className="calendar-more">+{items.length - 3} more</span>}
                              </div>
                            );
                          })}
                        </div>
                        <div className="calendar-legend">
                          <span><i className="scheduled" /> Scheduled</span>
                          <span><i className="completed" /> Completed</span>
                          <span><i className="cancelled" /> Cancelled</span>
                          <span><i className="overdue" /> Feedback not captured</span>
                        </div>
                      </section>
                    );
                  })() : (
                  <section className="card">
                    {renderMeetingsList(filterRecords(allMeetings))}
                  </section>
                  )}
                </>
              )}

              {/* ============================================ */}
              {/* CUSTOMER BRIEFS PAGE */}
              {/* ============================================ */}
              {page === 'Customer Briefs' && (
                <>
                  <div className="page-header">
                    <div className="page-header-content">
                      <span className="eyebrow">MEETING PREPARATION</span>
                      <div className="page-header-row">
                        <div>
                          <h1>Customer Briefs</h1>
                          <p>Be prepared for every conversation. Know what matters.</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="briefs-grid">
                    {allCustomers.map((c, i) => {
                      const customerOpenActions = openActions.filter(a => a.customerId === c.id);
                      const customerOverdue = overdueActions.filter(a => a.customerId === c.id);
                      return (
                        <button
                          key={c.id}
                          className="brief-card"
                          onClick={() => { openCustomerProfile(c.id); setTab('Brief'); }}
                        >
                          <div className="brief-card-header">
                            <Avatar name={c.title} size="default" variant={i} />
                            <Badge value={c.sentiment} size="small" />
                          </div>
                          <h3>{c.title}</h3>
                          <p>{[c.stakeholder, c.owner].filter(Boolean).join(' · ')}</p>
                          <div className="brief-card-stats">
                            <span className={customerOverdue.length > 0 ? 'warning' : ''}>
                              {customerOpenActions.length} open action{customerOpenActions.length === 1 ? '' : 's'}
                              {customerOverdue.length > 0 && ` · ${customerOverdue.length} overdue`}
                            </span>
                          </div>
                          <div className="brief-card-action">
                            <FileText size={14} /> Prepare Brief <ArrowRight size={14} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* ============================================ */}
              {/* ANALYTICS PAGE */}
              {/* ============================================ */}
              {page === 'Analytics & Insights' && (
                <>
                  <div className="page-header">
                    <div className="page-header-content">
                      <span className="eyebrow">EXECUTIVE INSIGHTS</span>
                      <div className="page-header-row">
                        <div>
                          <h1>Analytics & Insights</h1>
                          <p>Data-driven visibility into your customer relationships.</p>
                        </div>
                        <span className="date-pill">
                          <CalendarDays size={15} /> Last 6 months
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* KPI Row */}
                  <div className="stats-grid four-col">
                    <StatCard label="Total Customers" value={metrics.totalCustomers} icon={Building2} />
                    <StatCard label="Total Interactions" value={metrics.totalInteractions} icon={MessagesSquare} />
                    <StatCard 
                      label="Action Closure Rate" 
                      value={`${metrics.closureRate}%`} 
                      icon={Target}
                      status={metrics.closureRate >= 70 ? 'success' : 'warning'}
                    />
                    <StatCard 
                      label="Positive Feedback" 
                      value={`${metrics.positiveRate}%`} 
                      icon={Activity}
                      status={metrics.positiveRate >= 60 ? 'success' : 'default'}
                    />
                  </div>

                  <div className="analytics-grid">
                    {/* Sentiment Trend */}
                    <section className="analytics-card wide">
                      <h3>Sentiment Trend Over Time</h3>
                      <p>Monthly breakdown of customer feedback sentiment</p>
                      <div className="chart-legend">
                        <span><i className="legend-dot teal" /> Positive</span>
                        <span><i className="legend-dot gray" /> Neutral</span>
                        <span><i className="legend-dot amber" /> Concerned</span>
                        <span><i className="legend-dot rose" /> Critical</span>
                      </div>
                      <div className="chart-container medium">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={sentimentChartData}>
                            <CartesianGrid vertical={false} strokeDasharray="3 5" stroke="#e9eeed" />
                            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8a969a' }} />
                            <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8a969a' }} />
                            <Tooltip />
                            <Bar dataKey="Positive" fill="#178b79" radius={[4, 4, 0, 0]} maxBarSize={22} />
                            <Bar dataKey="Neutral" fill="#aebbbd" radius={[4, 4, 0, 0]} maxBarSize={22} />
                            <Bar dataKey="Concerned" fill="#d7a353" radius={[4, 4, 0, 0]} maxBarSize={22} />
                            <Bar dataKey="Critical" fill="#c9564a" radius={[4, 4, 0, 0]} maxBarSize={22} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </section>

                    {/* Action Status */}
                    <section className="analytics-card">
                      <h3>Action Status Distribution</h3>
                      <p>Current status of all tracked commitments</p>
                      <div className="status-breakdown">
                        {actionStatusData.map(s => (
                          <div key={s.status} className="status-item">
                            <div className="status-item-header">
                              <span className={`status-dot ${s.status.toLowerCase().replace(' ', '-')}`} />
                              <span>{s.status}</span>
                              <span className="status-count">{s.count}</span>
                            </div>
                            <div className="status-bar">
                              <div 
                                className={`status-bar-fill ${s.status.toLowerCase().replace(' ', '-')}`}
                                style={{ width: `${allActions.length ? (s.count / allActions.length) * 100 : 0}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* Feedback by Function */}
                    <section className="analytics-card">
                      <h3>Feedback by Function</h3>
                      <p>Distribution across business functions</p>
                      <div className="function-bars">
                        {functionChartData.map(f => (
                          <div key={f.function} className="function-bar">
                            <span className="function-label">{f.function}</span>
                            <div className="function-bar-track">
                              <div 
                                className="function-bar-fill"
                                style={{ width: `${(f.count / Math.max(1, ...functionChartData.map(x => x.count))) * 100}%` }}
                              />
                            </div>
                            <span className="function-count">{f.count}</span>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* Feedback by Customer / Business Unit */}
                    <section className="analytics-card">
                      <h3>Feedback by Customer / Business Unit</h3>
                      <p>Interactions recorded per account, with concerned or critical share</p>
                      {customerFeedbackData.length ? <div className="function-bars">
                        {customerFeedbackData.slice(0, 8).map(c => (
                          <button key={c.id} type="button" className="function-bar" onClick={() => openCustomerProfile(c.id)} style={{background:'none',border:0,padding:0,width:'100%',textAlign:'left',cursor:'pointer'}}>
                            <span className="function-label">{c.name}</span>
                            <div className="function-bar-track">
                              <div className="function-bar-fill" style={{ width: `${(c.count / Math.max(1, customerFeedbackData[0].count)) * 100}%` }} />
                            </div>
                            <span className="function-count">{c.count}{c.concerned ? ` · ${c.concerned} at risk` : ''}</span>
                          </button>
                        ))}
                      </div> : <p className="brief-empty">No feedback recorded yet.</p>}
                    </section>

                    {/* Critical Escalations */}
                    <section className="analytics-card">
                      <h3>Critical Escalations</h3>
                      <p>Open escalations and critical feedback needing leadership attention</p>
                      {openEscalations.length + criticalFeedback.length ? <div className="brief-list">
                        {[...openEscalations, ...criticalFeedback].slice(0, 6).map(r => (
                          <div key={r.id} className="brief-item concern" role="button" tabIndex={0} onClick={() => r.customerId && openCustomerProfile(r.customerId)} onKeyDown={ev=>{if(ev.key==='Enter'&&r.customerId)openCustomerProfile(r.customerId);}}>
                            <strong>{r.title}</strong>
                            <span className="brief-item-date">{getCustomerName(r.customerId)} · {r.kind === 'escalation' ? `Escalation · ${r.severity || 'high'}` : 'Critical feedback'}{r.date ? ` · ${formatShortDate(r.date)}` : ''}</span>
                          </div>
                        ))}
                      </div> : <p className="brief-empty">No open escalations or critical feedback.</p>}
                    </section>

                    {/* Feedback Categories */}
                    <section className="analytics-card">
                      <h3>Top Feedback Categories</h3>
                      <p>Most common types of customer feedback</p>
                      <div className="category-list">
                        {categoryChartData.slice(0, 6).map((c, i) => (
                          <div key={c.category} className="category-item">
                            <span className="category-rank">{i + 1}</span>
                            <span className="category-name">{c.category}</span>
                            <span className="category-count">{c.count}</span>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* At-Risk Customers */}
                    <section className="analytics-card wide">
                      <h3>Customers Requiring Attention</h3>
                      <p>Based on sentiment and overdue commitments</p>
                      <div className="risk-table">
                        <table>
                          <thead>
                            <tr>
                              <th>Customer</th>
                              <th>Sentiment</th>
                              <th>Overdue Actions</th>
                              <th>Last Contact</th>
                              <th></th>
                            </tr>
                          </thead>
                          <tbody>
                            {riskMetrics.slice(0, 5).map(r => (
                              <tr key={r.id}>
                                <td><strong>{r.name}</strong></td>
                                <td><Badge value={r.sentiment} size="small" /></td>
                                <td>
                                  <span className={r.overdueActions ? 'overdue-count' : ''}>
                                    {r.overdueActions} overdue
                                  </span>
                                </td>
                                <td>{getRelativeTime(r.lastInteraction)}</td>
                                <td>
                                  <button 
                                    className="text-btn"
                                    onClick={() => openCustomerProfile(r.id)}
                                  >
                                    View <ArrowRight size={12} />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>

                    {(['concernTheme','improvementTheme','appreciationTheme'] as const).map(field => {
                      const list = feedbackThemes([...allCustomers, ...allFeedback], field).filter(t => field !== 'concernTheme' || t.count > 1).slice(0, 6);
                      const max = Math.max(1, ...list.map(t => t.count));
                      const meta = field === 'concernTheme'
                        ? { title: 'Repeated concerns', sub: 'Concerns raised more than once', tone: 'amber' }
                        : field === 'improvementTheme'
                          ? { title: 'Top improvement themes', sub: 'Suggestions and new expectations', tone: 'blue' }
                          : { title: 'Customer appreciation themes', sub: 'Where customers see GCC doing well', tone: 'teal' };
                      return (
                        <section className="analytics-card theme-card" key={field}>
                          <h3>{meta.title}</h3>
                          <p>{meta.sub} · grouped by theme tag, then issue category, then function</p>
                          {list.length ? (
                            <ol className="theme-list">
                              {list.map(t => (
                                <li key={t.theme}>
                                  <span className="theme-name">{t.theme}</span>
                                  <span className="theme-bar"><i className={meta.tone} style={{ width: `${(t.count / max) * 100}%` }} /></span>
                                  <span className="theme-count">{t.count}</span>
                                </li>
                              ))}
                            </ol>
                          ) : <div className="theme-empty">Nothing repeated yet — themes appear as feedback accumulates.</div>}
                        </section>
                      );
                    })}
                    {/* Leader-wise Customer Connects */}
                    <section className="analytics-card wide">
                      <h3>Leader-wise Customer Connects</h3>
                      <p>Completed meetings by organizer and participant, plus standalone feedback. Linked feedback is not double-counted.</p>
                      <div className="leader-connects">
                        {leaderConnects.map((l, i) => (
                          <div key={l.leader} className="leader-connect-row">
                            <div className="leader-info">
                              <Avatar name={l.leader} size="small" variant={i} />
                              <div>
                                <strong>{l.leader}</strong>
                                <small>{l.customers} customer{l.customers === 1 ? '' : 's'}</small>
                              </div>
                            </div>
                            <div className="leader-stats">
                              <span className="leader-stat">{l.interactions} interaction{l.interactions === 1 ? '' : 's'}</span>
                              <span className="leader-stat">{l.openActions} open action{l.openActions === 1 ? '' : 's'}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* Action Ageing Analysis */}
                    <section className="analytics-card">
                      <h3>Action Ageing Analysis</h3>
                      <p>Open action items by age</p>
                      <div className="ageing-chart">
                        {actionAgeingData.map(a => (
                          <div key={a.range} className="ageing-bar">
                            <span className="ageing-label">{a.range}</span>
                            <div className="ageing-bar-track">
                              <div 
                                className={`ageing-bar-fill ${a.severity}`}
                                style={{ width: `${openActions.length ? (a.count / openActions.length) * 100 : 0}%` }}
                              />
                            </div>
                            <span className="ageing-count">{a.count}</span>
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>
                </>
              )}

              {/* ============================================ */}
              {/* ESCALATIONS PAGE */}
              {/* ============================================ */}
              {page === 'Escalations' && (
                <>
                  <div className="page-header">
                    <div className="page-header-content">
                      <span className="eyebrow">CRITICAL ISSUE MANAGEMENT</span>
                      <div className="page-header-row">
                        <div>
                          <h1>Escalations</h1>
                          <p>Critical issues requiring leadership attention and resolution.</p>
                        </div>
                        <button data-create className="btn-primary" onClick={() => openModal('escalation')}>
                          <Plus size={16} /> Raise Escalation
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Quick Stats */}
                  <div className="quick-stats">
                    <button
                      className={`quick-stat ${filter === 'All' ? 'active' : ''}`}
                      onClick={() => setFilter('All')}
                    >
                      <span className="quick-stat-value">{allEscalations.length}</span>
                      <span className="quick-stat-label">Total</span>
                    </button>
                    <button
                      className={`quick-stat warning ${filter === 'Open' ? 'active' : ''}`}
                      onClick={() => setFilter('Open')}
                    >
                      <span className="quick-stat-value">{allEscalations.filter(e => e.status === 'Open').length}</span>
                      <span className="quick-stat-label">Open</span>
                    </button>
                    <button
                      className={`quick-stat ${filter === 'Under Review' ? 'active' : ''}`}
                      onClick={() => setFilter('Under Review')}
                    >
                      <span className="quick-stat-value">{allEscalations.filter(e => e.status === 'Under Review').length}</span>
                      <span className="quick-stat-label">Under Review</span>
                    </button>
                    <button
                      className={`quick-stat ${filter === 'In Progress' ? 'active' : ''}`}
                      onClick={() => setFilter('In Progress')}
                    >
                      <span className="quick-stat-value">{allEscalations.filter(e => e.status === 'In Progress').length}</span>
                      <span className="quick-stat-label">In Progress</span>
                    </button>
                    <button
                      className={`quick-stat success ${filter === 'Resolved' ? 'active' : ''}`}
                      onClick={() => setFilter('Resolved')}
                    >
                      <span className="quick-stat-value">{allEscalations.filter(e => e.status === 'Resolved').length}</span>
                      <span className="quick-stat-label">Resolved</span>
                    </button>
                  </div>

                  {/* Filters */}
                  <div className="filters-bar">
                    <div className="search-filter">
                      <Search size={16} />
                      <input
                        placeholder="Search escalations, customers, assignees..."
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                      />
                    </div>
                    <select value={filter} onChange={e => setFilter(e.target.value)} className="filter-select">
                      <option value="All">All Status</option>
                      <option value="Open">Open</option>
                      <option value="Under Review">Under Review</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved</option>
                      <option value="Closed">Closed</option>
                    </select>
                    <span className="filter-count">
                      {filterRecords(allEscalations).length} escalations
                    </span>
                  </div>

                  <section className="card">
                    {renderEscalationList(filterRecords(allEscalations))}
                  </section>
                </>
              )}

              {/* ============================================ */}
              {/* NOTIFICATIONS PAGE */}
              {/* ============================================ */}
              {page === 'Notifications' && (
                <>
                  <div className="page-header">
                    <div className="page-header-content">
                      <span className="eyebrow">STAY INFORMED</span>
                      <div className="page-header-row">
                        <div>
                          <h1>
                            Notifications
                            {unreadCount > 0 && <span className="unread-badge">{unreadCount}</span>}
                          </h1>
                          <p>Alerts and reminders for your attention.</p>
                        </div>
                        <button 
                          className="btn-secondary"
                          disabled={unreadCount === 0}
                          onClick={markAllNotifsRead}
                        >
                          {unreadCount === 0 ? 'All caught up' : 'Mark all as read'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {notificationGroups.length > 0 ? (
                    notificationGroups.map(group => {
                      const GroupIcon = group.icon;
                      return (
                        <section key={group.key} className="card notifications-card">
                          <h3>
                            <GroupIcon size={15} /> {group.label}
                            <span className="group-count">{group.items.length}</span>
                          </h3>
                          <div className="notifications-list">
                            {group.items.map(n => {
                              const read = isNotifRead(n.id);
                              return (
                                <button
                                  key={n.id}
                                  className={`notification-item${read ? ' read' : ''}`}
                                  onClick={() => {
                                    markNotifRead(n.id);
                                    if (n.kind === 'meeting') {
                                      openCustomerProfile(n.record.customerId!);
                                      setTab('Brief');
                                    } else {
                                      openModal(n.kind, n.record);
                                    }
                                  }}
                                >
                                  <span className={`notification-icon ${group.iconTone}`}>
                                    <GroupIcon size={18} />
                                  </span>
                                  <div className="notification-content">
                                    <strong>{n.message}</strong>
                                    <span>{n.title}{n.record.customerId ? ` · ${getCustomerName(n.record.customerId)}` : ''}{n.record.due ? ` · due ${formatShortDate(n.record.due)}` : n.record.date ? ` · ${formatShortDate(n.record.date)}` : ''}</span>
                                  </div>
                                  {!read && <span className="notification-dot" />}
                                  <ArrowRight size={16} />
                                </button>
                              );
                            })}
                          </div>
                        </section>
                      );
                    })
                  ) : (
                    <section className="card notifications-card">
                      <EmptyState
                        icon={Bell}
                        title="You're all caught up!"
                        description="No overdue commitments, upcoming meetings, or alerts right now."
                      />
                    </section>
                  )}
                </>
              )}

              {/* ============================================ */}
              {/* ADMINISTRATION PAGE */}
              {/* ============================================ */}
              {page === 'Administration' && (
                <>
                  <div className="page-header">
                    <div className="page-header-content">
                      <span className="eyebrow">WORKSPACE</span>
                      <div className="page-header-row">
                        <div>
                          <h1>Settings</h1>
                          <p>Members, your alerts and system status.</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="admin-tabs" role="tablist" aria-label="Administration sections">
                    {([['team', 'Team & access'], ['alerts', 'My alerts'], ...(member?.role === 'admin' || !signedIn ? [['system', 'System']] : [])] as [typeof adminTab, string][]).map(([key, label]) => (
                      <button key={key} role="tab" aria-selected={adminTab === key} className={adminTab === key ? 'active' : ''} onClick={() => setAdminTab(key)}>{label}</button>
                    ))}
                  </div>

                  {adminTab === 'team' && (
                    <>
                      <WorkspaceAccess signedIn={signedIn} onChange={refreshWorkspace} customers={allCustomers.map(c => ({ id: c.id, title: c.title, function: c.function }))} />
                      <details className="role-guide">
                        <summary>What can each role see?</summary>
                        <table>
                          <tbody>
                            <tr><th>Administrator</th><td>Everything, plus inviting and managing members</td></tr>
                            <tr><th>GCC leadership</th><td>All customers, feedback, actions and analytics</td></tr>
                            <tr><th>Function head</th><td>Customers in their functions (or assigned to them)</td></tr>
                            <tr><th>Relationship owner</th><td>Customers they own (or assigned to them)</td></tr>
                            <tr><th>Action owner</th><td>Only the actions assigned to them</td></tr>
                          </tbody>
                        </table>
                        <p>Records marked <strong>Restricted</strong> are visible only to their creator and the people listed on them.</p>
                      </details>
                    </>
                  )}

                  {adminTab === 'alerts' && (
                    <section className="settings-card">
                      <h3>Alerts in the app</h3>
                      <p className="settings-sub">Choose what appears under the bell.</p>
                      <div className="switch-list">
                        {([
                          ['overdue', 'Overdue and due-soon commitments'],
                          ['meetings', 'Upcoming meetings and missing post-meeting feedback'],
                          ['critical', 'Critical customer feedback'],
                          ['escalations', 'Open escalations'],
                        ] as const).map(([key, label]) => (
                          <label key={key} className="switch-row">
                            <span>{label}</span>
                            <input type="checkbox" role="switch" className="switch" checked={notifyPrefs[key]} onChange={e => setNotifyPrefs(prev => { const next = { ...prev, [key]: e.target.checked }; void savePreferences(readNotifications, next); return next; })} />
                          </label>
                        ))}
                      </div>
                      <h3 className="settings-gap">Email</h3>
                      <div className="switch-list">
                        <label className="switch-row">
                          <span>Also email me a daily reminder for the alerts above{userEmail ? <small>Sent to {userEmail}</small> : null}</span>
                          <input type="checkbox" role="switch" className="switch" checked={channels.email} onChange={e => void saveChannels({ ...channels, email: e.target.checked })} />
                        </label>
                      </div>
                    </section>
                  )}

                  {adminTab === 'system' && (
                    <>
                      {signedIn ? <JobStatus /> : <section className="settings-card"><h3>Reminder service</h3><p className="settings-sub">Sign in as an administrator to see reminder and email status.</p></section>}
                    </>
                  )}
                </>
              )}

              {/* ============================================ */}
              {/* SEARCH RESULTS PAGE */}
              {/* ============================================ */}
              {page === 'Search' && (
                <>
                  <div className="page-header">
                    <div className="page-header-content">
                      <span className="eyebrow">SEARCH RESULTS</span>
                      <div className="page-header-row">
                        <div>
                          <h1>{query ? <>Search: &ldquo;{query}&rdquo;</> : 'Search & History'}</h1>
                          <p>Results from across your workspace.</p>
                        </div>
                        <button className="btn-secondary" onClick={() => navigateTo('Overview')}>
                          <X size={16} /> Clear Search
                        </button>
                      </div>
                    </div>
                  </div>

                  {(() => {
                    const anyFilter = customerFilter !== 'All' || !!stakeholderFilter || statusFilter !== 'All' || categoryFilter !== 'All' || ownerFilter !== 'All' || functionFilter !== 'All' || sentimentFilter !== 'All' || !!dateRangeFilter.start || !!dateRangeFilter.end;
                    return (
                      <section className="search-filters" aria-label="Search filters">
                        <label>Customer / BU<select value={customerFilter} onChange={e=>setCustomerFilter(e.target.value)}><option value="All">All customers</option>{allCustomers.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
                        <label>Stakeholder<input value={stakeholderFilter} onChange={e=>setStakeholderFilter(e.target.value)} placeholder="Any stakeholder"/></label>
                        <label>GCC leader<select value={ownerFilter} onChange={e => setOwnerFilter(e.target.value)}><option value="All">All leaders</option>{gccLeaders.map(l => <option key={l.id} value={sample ? l.name : l.email}>{l.name}</option>)}</select></label>
                        <label>Function<select value={functionFilter} onChange={e => setFunctionFilter(e.target.value)}><option value="All">All functions</option>{businessFunctions.map(f => <option key={f} value={f}>{f}</option>)}</select></label>
                        <label>Status<select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>{['All','Open','In Progress','Delayed','Closed','Scheduled','Completed','Cancelled','Rescheduled','Under Review','Resolved'].map(v=><option key={v} value={v}>{v === 'All' ? 'Any status' : v}</option>)}</select></label>
                        <label>Sentiment<select value={sentimentFilter} onChange={e => setSentimentFilter(e.target.value)}><option value="All">Any sentiment</option>{['Positive','Neutral','Concerned','Critical'].map(v => <option key={v} value={v}>{v}</option>)}</select></label>
                        <label>Issue category<select value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}>{['All',...feedbackCategories].map(v=><option key={v} value={v}>{v === 'All' ? 'Any category' : v}</option>)}</select></label>
                        <label>From<input type="date" value={dateRangeFilter.start} onChange={e => setDateRangeFilter(prev => ({ ...prev, start: e.target.value }))} /></label>
                        <label>To<input type="date" value={dateRangeFilter.end} onChange={e => setDateRangeFilter(prev => ({ ...prev, end: e.target.value }))} /></label>
                        <div className="search-filters-actions">
                          <button type="button" className="chip-btn" disabled={!anyFilter} onClick={() => { setStatusFilter('All'); setCategoryFilter('All'); setCustomerFilter('All'); setStakeholderFilter(''); setOwnerFilter('All'); setFunctionFilter('All'); setSentimentFilter('All'); setDateRangeFilter({ start: '', end: '' }); }}><X size={14} /> Reset filters</button>
                        </div>
                      </section>
                    );
                  })()}
                  <div className="search-results" aria-live="polite">
                    {searchBusy?<p>Searching authorized records…</p>:<>
                    {(() => { const n = sample ? filterRecords(rows).length : searchResults.total; return n ? <p className="search-count">{n} result{n === 1 ? '' : 's'}</p> : null; })()}
                    <div className="search-list">
                    {(sample?filterRecords(rows):searchResults.rows).map(r=>(
                      <button className="search-row" key={r.id} onClick={()=>r.kind==='customer'?openCustomerProfile(r.id):openModal(r.kind,r)}>
                        <span className={`kind-chip ${r.kind}`}>{r.kind}</span>
                        <span className="search-main">
                          <strong>{r.title}</strong>
                          <small>{[r.kind === 'customer' ? r.function : getCustomerName(r.customerId), r.owner, formatShortDate(r.date || r.due)].filter(Boolean).join(' · ')}</small>
                        </span>
                        {(r.sentiment || r.status) && <Badge value={r.sentiment || r.status} size="small" />}
                        <ArrowRight size={15} className="search-arrow" />
                      </button>
                    ))}
                    </div>
                    {!(sample?filterRecords(rows).length:searchResults.total)&&<EmptyState icon={Search} title="No results found" description="Try another keyword or filter." />}
                    {!sample&&searchResults.total>25&&<div className="search-pager"><button className="chip-btn" disabled={searchPage<=1} onClick={()=>setSearchPage(p=>p-1)}><ChevronLeft size={14} /> Previous</button><span>Page {searchPage} of {Math.ceil(searchResults.total/25)}</span><button className="chip-btn" disabled={searchPage*25>=searchResults.total} onClick={()=>setSearchPage(p=>p+1)}>Next <ChevronRight size={14} /></button></div>}
                    </>}
                  </div>
                </>
              )}
            </>
          )}
        </main>
      </div>

      {mobileMore&&<nav className="mobile-more" aria-label="More modules">{[...navigation.map(n=>n[0]),'Notifications','Administration'].map(name=><button key={name} onClick={()=>{navigateTo(name);setMobileMore(false);}}>{name==='Administration'?'Settings':name}</button>)}<button onClick={()=>setMobileMore(false)}>Close menu</button></nav>}
      {/* Mobile Navigation */}
      <nav className="mobile-nav">
        <button onClick={() => navigateTo('Overview')} className={page === 'Overview' ? 'active' : ''}>
          <LayoutDashboard size={20} />
          <span>Home</span>
        </button>
        <button onClick={() => navigateTo('Customer 360°')} className={page === 'Customer 360°' ? 'active' : ''}>
          <Building2 size={20} />
          <span>Customers</span>
        </button>
        <button data-create className="mobile-capture" onClick={() => openModal('feedback')}>
          <Plus size={24} />
          <span>Capture</span>
        </button>
        <button onClick={() => navigateTo('Action Tracker')} className={page === 'Action Tracker' ? 'active' : ''}>
          <ListTodo size={20} />
          <span>Actions</span>
        </button>
        <button onClick={() => setMobileMore(v=>!v)} aria-expanded={mobileMore} aria-label="More modules"><MoreHorizontal size={20} /><span>More</span></button>
      </nav>

      {/* ============================================ */}
      {/* MODAL */}
      {/* ============================================ */}
      {modal && (
        <div 
          className="modal-backdrop"
          onClick={e => {
            if (e.target === e.currentTarget) {
              if (confirm('Discard unsaved changes?')) setModal(null);
            }
          }}
        >
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <div className="modal-header">
              <div>
                <span className="modal-eyebrow">
                  {modal === 'feedback' ? 'BUILD YOUR RELATIONSHIP MEMORY' :
                   modal === 'action' ? 'TRACK COMMITMENTS' :
                   modal === 'meeting' ? 'SCHEDULE INTERACTION' :
                   modal === 'escalation' ? 'ESCALATE CRITICAL ISSUE' :
                   modal === 'discussion' ? 'PLAN THE NEXT CONVERSATION' :
                   'MANAGE CUSTOMER'}
                </span>
                <h2 id="modal-title">
                  {modal === 'discussion' ? (edit?.id ? 'Update discussion point' : 'Add discussion point') : <>{edit ? 'Update' : modal === 'feedback' ? 'Capture Feedback' : 'Create'} {modal !== 'feedback' ? modal : ''}</>}
                </h2>
              </div>
              <button 
                className="modal-close"
                aria-label="Close" 
                onClick={() => {
                  if (confirm('Discard unsaved changes?')) setModal(null);
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Quick/Detailed Mode Toggle for Feedback */}
            {modal === 'feedback' && !edit && (
              <div className="capture-mode-toggle">
                <button 
                  className={captureMode === 'quick' ? 'active' : ''}
                  onClick={() => setCaptureMode('quick')}
                >
                  <Zap size={14} /> Quick Capture
                </button>
                <button 
                  className={captureMode === 'detailed' ? 'active' : ''}
                  onClick={() => setCaptureMode('detailed')}
                >
                  <FileText size={14} /> Detailed
                </button>
              </div>
            )}

            <form onSubmit={handleSave} ref={el => { if (el && assignedOnly) el.querySelectorAll<HTMLInputElement>('[name]').forEach(i => { if (!ASSIGNEE_FIELDS.has(i.name)) i.disabled = true; }); }}>
              {assignedOnly && <p className="assigned-note">You can update the status, progress notes, closure remarks, customer confirmation and evidence. The rest is set by the person who assigned this action.</p>}
              {!sample && <fieldset><legend>Record visibility</legend>
                <label><input type="checkbox" name="sensitive" defaultChecked={!!edit?.sensitive} /> Restricted to creator and explicitly allowed members</label>
                <label className="form-label">Allowed member emails (comma separated)<input className="form-input" name="allowedEmails" defaultValue={Array.isArray(edit?.allowedEmails)?edit.allowedEmails.join(', '):''} /></label>
              </fieldset>}
              {/* Title / Summary Field */}
              <label className="form-label">
                <FieldLabel>{modal === 'customer' ? 'Customer / Business Unit Name' :
                 modal === 'feedback' ? 'What did you discuss?' :
                 modal === 'meeting' ? 'Meeting Title' :
                 modal === 'escalation' ? 'Escalation Title' :
                 modal === 'discussion' ? 'Point to raise with the customer' :
                 'Action Title'}</FieldLabel>
                <div className="textarea-with-voice">
                  <textarea
                    autoFocus
                    required
                    name="title"
                    maxLength={4000}
                    value={voiceText}
                    onChange={e => setVoiceText(e.target.value)}
                    placeholder={
                      modal === 'feedback' 
                        ? 'Key takeaways, feedback, and what matters next…'
                        : modal === 'discussion'
                        ? 'Topic, issue or question you want to raise in the next meeting…'
                        : modal === 'action'
                        ? 'Describe the commitment or action item...'
                        : 'Enter a descriptive title'
                    }
                    rows={modal === 'feedback' ? 4 : 2}
                    className="form-textarea"
                  />
                  {modal === 'feedback' && (
                    <button
                      type="button"
                      className={`voice-input-btn ${isRecording ? 'recording' : ''}`}
                      onClick={startVoiceInput}
                      title={isRecording ? 'Recording...' : 'Voice input'}
                    >
                      <Mic size={16} />
                      {isRecording && <span className="recording-indicator" />}
                    </button>
                  )}
                </div>
              </label>

              {/* Customer Selection (for non-customer modals) */}
              {modal !== 'customer' && !selectedCustomer && (
                <label className="form-label">
                  <FieldLabel>Customer</FieldLabel>
                  <select 
                    required 
                    name="customerId" 
                    defaultValue={edit?.customerId || ''}
                    className="form-select"
                  >
                    <option value="" disabled>Select customer</option>
                    {allCustomers.map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </label>
              )}

              {(modal === 'feedback' || modal === 'discussion') && (
                <label className="form-label">
                  {modal === 'discussion' ? 'Contact person (optional)' : 'Customer representative'}
                  <input name="customerRepresentative" list="customer-representatives" defaultValue={String(edit?.customerRepresentative || '')} maxLength={200} placeholder={modal === 'discussion' ? 'Who should this be raised with?' : 'Who gave this feedback?'} className="form-input" />
                  <datalist id="customer-representatives">
                    {[...new Set((selectedCustomer ? [selectedCustomer] : allCustomers).flatMap(c => [c.stakeholder, ...(Array.isArray(c.additionalStakeholders) ? (c.additionalStakeholders as { name: string }[]).map(s => s.name) : [])]).filter(Boolean).map(String))].map(n => <option key={n} value={n} />)}
                  </datalist>
                </label>
              )}

              {(modal === 'feedback' || modal === 'discussion') && (
                <label className="form-label">
                  {modal === 'discussion' ? 'Raise in meeting' : 'Linked meeting (optional)'}
                  <select name="meetingId" defaultValue={String(edit?.meetingId || '')} className="form-select">
                    <option value="">{modal === 'discussion' ? 'Next meeting with this customer' : 'Not linked to a meeting'}</option>
                    {allMeetings.filter(m => m.status !== 'Cancelled' && (!selectedCustomer || m.customerId === selectedCustomer.id)).slice().reverse().map(m => (
                      <option key={m.id} value={m.id}>{formatShortDate(m.date)} · {m.title}{selectedCustomer ? '' : ` · ${getCustomerName(m.customerId)}`}{m.type ? ` (${m.type})` : ''}</option>
                    ))}
                  </select>
                </label>
              )}

              {/* Customer-specific fields */}
              {modal === 'customer' && (
                <>
                  <div className="form-row">
                    <label className="form-label">
                      Business Function
                      <select 
                        name="function" 
                        defaultValue={edit?.function || 'Operations'}
                        className="form-select"
                      >
                        {businessFunctions.map(f => (
                          <option key={f}>{f}</option>
                        ))}
                      </select>
                    </label>
                    <label className="form-label">
                      Location
                      <input 
                        name="location" 
                        defaultValue={edit?.location} 
                        placeholder="City, Country"
                        className="form-input"
                      />
                    </label>
                  </div>
                  <label className="form-label">
                    Primary Stakeholder
                    <input 
                      name="stakeholder" 
                      defaultValue={edit?.stakeholder}
                      placeholder="Full name"
                      className="form-input"
                    />
                  </label>

                  {([['stakeholderTitle','Designation'],['stakeholderFunction','Stakeholder function'],['stakeholderLocation','Stakeholder location']] as const).map(([key,label])=><label className="form-label" key={key}>{label}<input name={key} defaultValue={String(edit?.[key]||'')} className="form-input"/></label>)}
                  <label className="form-label">Stakeholder criticality<select name="stakeholderCriticality" defaultValue={String(edit?.stakeholderCriticality||'medium')} className="form-select">{['low','medium','high','executive'].map(v=><option key={v}>{v}</option>)}</select></label>
                  <label className="form-label">GCC leaders who interacted (comma separated)<input name="stakeholderLeaders" defaultValue={Array.isArray(edit?.stakeholderLeaders)?edit.stakeholderLeaders.join(', '):''} className="form-input"/></label>
                  {/* Additional Stakeholders Management */}
                  <div className="form-label">
                    <span>Additional Stakeholders</span>
                    <div className="stakeholder-builder">
                      {modalStakeholders.map((s, idx) => (
                        <div key={idx} className="stakeholder-row">
                          <input
                            placeholder="Name"
                            value={s.name}
                            onChange={e => {
                              const updated = [...modalStakeholders];
                              updated[idx] = { ...s, name: e.target.value };
                              setModalStakeholders(updated);
                            }}
                            className="form-input"
                          />
                          <input
                            placeholder="Title"
                            value={s.title}
                            onChange={e => {
                              const updated = [...modalStakeholders];
                              updated[idx] = { ...s, title: e.target.value };
                              setModalStakeholders(updated);
                            }}
                            className="form-input"
                          />
                          {(['function','location'] as const).map(key=><input key={key} aria-label={`Stakeholder ${key}`} placeholder={key==='function'?'Function':'Location'} value={s[key]||''} onChange={e=>setModalStakeholders(old=>old.map((v,i)=>i===idx?{...v,[key]:e.target.value}:v))} className="form-input"/>)}
                          <input aria-label="GCC leaders who interacted" placeholder="GCC leaders, comma separated" value={(s.leaders||[]).join(',')} onChange={e=>setModalStakeholders(old=>old.map((v,i)=>i===idx?{...v,leaders:e.target.value.split(',')}:v))} className="form-input"/>
                          <select
                            value={s.criticality}
                            onChange={e => {
                              const updated = [...modalStakeholders];
                              updated[idx] = { ...s, criticality: e.target.value };
                              setModalStakeholders(updated);
                            }}
                            className="form-select"
                          >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="executive">Executive</option>
                          </select>
                          <button
                            type="button"
                            className="btn-icon-danger"
                            onClick={() => setModalStakeholders(modalStakeholders.filter((_, i) => i !== idx))}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        className="btn-add-row"
                        onClick={() => setModalStakeholders([...modalStakeholders, { name: '', title: '', criticality: 'medium' }])}
                      >
                        <UserPlus size={14} /> Add Stakeholder
                      </button>
                    </div>
                  </div>


                </>
              )}

              {/* Common owner/date fields */}
              <div className="form-row">
                <label className="form-label">
                  <FieldLabel required={modal === 'action'}>{modal === 'action' ? 'Action Owner' : modal === 'discussion' ? 'Raised by' : 'Relationship / Meeting Owner'}</FieldLabel>
                  {modal === 'discussion' ? (
                    <input name="raisedBy" maxLength={200} autoComplete="off" placeholder="Type a name" defaultValue={String(edit?.raisedBy || edit?.owner || member?.name || '')} className="form-input" />
                  ) : <select 
                    required={modal === 'action'}
                    name={sample ? "owner" : "ownerEmail"} 
                    defaultValue={sample ? edit?.owner || selectedCustomer?.owner || '' : edit?.ownerEmail || (lockedCustomerOwner || modal === 'discussion' ? member?.email : selectedCustomer?.ownerEmail) || ''}
                    className="form-select"
                  >
                    {!lockedCustomerOwner && <option value="">Select owner</option>}
                    {gccLeaders.filter(l => !lockedCustomerOwner || l.email === (edit?.ownerEmail || member?.email)).map(l => (
                      <option key={l.id} value={sample ? l.name : l.email}>{l.name}</option>
                    ))}
                  </select>}
                </label>
                {modal !== 'customer' && (
                  <label className="form-label">
                    <FieldLabel required={modal !== 'action'}>{modal === 'action' ? 'Due Date' : modal === 'discussion' ? 'Noted on' : 'Date'}</FieldLabel>
                    <input 
                      required={modal !== 'action'}
                      type="date"
                      name={modal === 'action' ? 'due' : 'date'}
                      defaultValue={
                        edit?.due || 
                        edit?.date || 
                        (modal !== 'action' ? new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '')
                      }
                      className="form-input"
                    />
                  </label>
                )}
              </div>

              {/* Sentiment for customer and feedback */}
              {['customer', 'feedback'].includes(modal) && (
                <label className="form-label">
                  Overall Sentiment
                  <select 
                    name="sentiment" 
                    defaultValue={edit?.sentiment || 'Neutral'}
                    className="form-select"
                  >
                    <option value="Positive">Positive</option>
                    <option value="Neutral">Neutral</option>
                    <option value="Concerned">Concerned</option>
                    <option value="Critical">Critical</option>
                  </select>
                </label>
              )}

              {/* Feedback-specific fields */}
              {modal==='feedback'&&<FeedbackFields key={edit?.id||'new'} record={edit} members={gccLeaders.map(l=>({email:l.email,name:l.name}))}/>}
              {modal === 'feedback' && (captureMode === 'detailed' || edit) && (
                <>
                  <label className="form-label">
                    Category
                    <select 
                      name="category" 
                      defaultValue={edit?.category || 'General Feedback'}
                      className="form-select"
                    >
                      {feedbackCategories.map(c => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label className="form-label">
                    Description
                    <textarea
                      name="description"
                      defaultValue={edit?.description}
                      placeholder="Additional context and details..."
                      rows={3}
                      className="form-textarea"
                    />
                  </label>
                </>
              )}

              {/* Meeting-specific fields */}
              {modal === 'meeting' && (
                <>
                  <div className="form-row">
                    <label className="form-label">
                      Meeting Type
                      <select 
                        name="type" 
                        defaultValue={edit?.type || 'General Discussion'}
                        className="form-select"
                      >
                        {[...meetingTypes, ...(edit?.type && !meetingTypes.includes(String(edit.type)) ? [String(edit.type)] : [])].map(t => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                    </label>
                    <label className="form-label">
                      Status
                      <select 
                        name="status" 
                        defaultValue={edit?.status || 'Scheduled'}
                        className="form-select"
                      >
                        <option>Scheduled</option>
                        <option>Completed</option>
                        <option>Cancelled</option>
                        <option>Rescheduled</option>
                      </select>
                    </label>
                  </div>
                  <label className="form-label">
                    Location
                    <input 
                      name="location" 
                      defaultValue={edit?.location}
                      placeholder="Office, Virtual - Teams, etc."
                      className="form-input"
                    />
                  </label>

                  {/* Meeting Participants */}
                  <div className="form-label">
                    <span>GCC Participants</span>
                    <div className="participant-picker">
                      {gccLeaders.map(leader => (
                        <label key={leader.id} className="participant-checkbox">
                          <input
                            type="checkbox"
                            checked={modalParticipants.includes(leader.name)}
                            onChange={e => {
                              if (e.target.checked) {
                                setModalParticipants([...modalParticipants, leader.name]);
                              } else {
                                setModalParticipants(modalParticipants.filter(p => p !== leader.name));
                              }
                            }}
                          />
                          <Avatar name={leader.name} size="xs" />
                          <span>{leader.name}</span>
                          <small>{leader.role}</small>
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {modal==='meeting' && <><label className="form-label">Time<input type="time" name="time" defaultValue={edit?.time||'09:00'} className="form-input" /></label><label className="form-label">Customer participants<input name="customerParticipants" defaultValue={String(edit?.customerParticipants||'')} className="form-input" /></label><label className="form-label">Discussion summary<textarea name="summary" defaultValue={edit?.summary} className="form-textarea" /></label></>}
              {modal === 'discussion' && (
                <fieldset className="discussion-outcome">
                  <legend>Outcome (fill in during or after the meeting)</legend>
                  <label className="form-label">Stage
                    <select name="stage" defaultValue={STAGES.includes(edit?.stage as typeof STAGES[number]) ? String(edit!.stage) : discussionStage(edit || { id: '', kind: 'discussion', title: '' }, !!edit?.id && rows.some(r => r.id === `${edit.id}:action`))} className="form-select">
                      {STAGES.map(st => <option key={st} value={st}>{st}</option>)}
                    </select>
                  </label>
                  <label className="form-label">Customer response<textarea name="customerResponse" defaultValue={String(edit?.customerResponse || '')} placeholder="What did the customer say?" className="form-textarea" /></label>
                  <label className="form-label">Decision taken<textarea name="decision" defaultValue={String(edit?.decision || '')} placeholder="What was agreed?" className="form-textarea" /></label>
                  <div className="form-row">
                    <label className="form-label">Follow-up action owner
                      <input name="actionOwnerName" list="discussion-owner-names" maxLength={200} autoComplete="off" placeholder="Type a name (optional)" defaultValue={String(edit?.actionOwnerName || gccLeaders.find(l => l.email === edit?.actionOwnerEmail)?.name || '')} disabled={!!edit?.id && rows.some(r => r.id === `${edit.id}:action`)} className="form-input" />
                      <datalist id="discussion-owner-names">{gccLeaders.map(l => <option key={l.id} value={l.name} />)}</datalist>
                    </label>
                    <label className="form-label">Expected closure date<input type="date" name="actionDue" defaultValue={String(edit?.actionDue || '')} disabled={!!edit?.id && rows.some(r => r.id === `${edit.id}:action`)} className="form-input" /></label>
                  </div>
                  <p className="form-hint">{edit?.id && rows.some(r => r.id === `${edit.id}:action`) ? 'A follow-up action is already tracked under Actions.' : 'Naming an owner creates a tracked action once the customer response is recorded. Team members get it and its reminders; any other name is tracked by you.'}</p>
                </fieldset>
              )}
              {modal==='action' && <label className="form-label">Progress notes<textarea name="progressNotes" defaultValue={String(edit?.progressNotes||'')} className="form-textarea" /></label>}
              {/* Action-specific fields */}
              {modal === 'action' && (
                <>
                  <div className="form-row">
                    <label className="form-label">
                      Function / team
                      <select name="function" defaultValue={String(edit?.function || '')} className="form-select">
                        <option value="">Not set</option>
                        {businessFunctions.map(f => <option key={f} value={f}>{f}</option>)}
                      </select>
                    </label>
                    <label className="form-label">
                      Priority
                      <select 
                        name="priority" 
                        defaultValue={edit?.priority || 'Medium'}
                        className="form-select"
                      >
                        <option>Low</option>
                        <option>Medium</option>
                        <option>High</option>
                        <option>Critical</option>
                      </select>
                    </label>
                    <label className="form-label">
                      Status
                      <select 
                        name="status" 
                        defaultValue={edit?.status || 'Open'}
                        className="form-select"
                      >
                        <option>Open</option>
                        <option>In Progress</option>
                        <option>Delayed</option>
                        <option>Closed</option>
                      </select>
                    </label>
                  </div>
                  <label className="form-label">
                    Description
                    <textarea
                      name="description"
                      defaultValue={edit?.description}
                      placeholder="What needs to be done..."
                      rows={2}
                      className="form-textarea"
                    />
                  </label>
                  <label className="form-label">
                    Closure Notes
                    <textarea
                      name="closure"
                      defaultValue={edit?.closure}
                      placeholder="Required when closing an action..."
                      rows={2}
                      className="form-textarea"
                    />
                  </label>
                  <div className="form-checkboxes">
                    <label className="form-checkbox">
                      <input 
                        type="checkbox" 
                        name="confirmationRequired"
                        defaultChecked={edit?.confirmationRequired}
                      />
                      <span>Customer confirmation required</span>
                    </label>
                    <label className="form-checkbox">
                      <input 
                        type="checkbox" 
                        name="confirmed"
                        defaultChecked={edit?.confirmed}
                      />
                      <span>Customer has confirmed closure</span>
                    </label>
                  </div>
                </>
              )}

              {/* Escalation-specific fields */}
              {modal === 'escalation' && (
                <>
                  <div className="form-row">
                    <label className="form-label">
                      Severity
                      <select
                        name="severity"
                        defaultValue={(edit?.severity as string) || 'high'}
                        className="form-select"
                      >
                        <option value="critical">Critical</option>
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                      </select>
                    </label>
                    <label className="form-label">
                      Status
                      <select
                        name="status"
                        defaultValue={edit?.status || 'Open'}
                        className="form-select"
                      >
                        <option>Open</option>
                        <option>Under Review</option>
                        <option>In Progress</option>
                        <option>Resolved</option>
                        <option>Closed</option>
                      </select>
                    </label>
                  </div>
                  <label className="form-label">
                    Assigned To
                    <select
                      name="assignedTo"
                      defaultValue={(edit?.assignedTo as string) || ''}
                      className="form-select"
                    >
                      <option value="">Select assignee</option>
                      {gccLeaders.map(l => (
                        <option key={l.id} value={sample ? l.name : l.email}>{l.name} - {l.role}</option>
                      ))}
                    </select>
                  </label>
                  <label className="form-label">
                    Description
                    <textarea
                      name="description"
                      defaultValue={edit?.description}
                      placeholder="Describe the issue, impact, and why it needs escalation..."
                      rows={3}
                      className="form-textarea"
                    />
                  </label>
                </>
              )}

              {/* Attachments / Evidence (action + feedback) */}
              {(modal === 'action' || modal === 'feedback') && (
                <div className="form-label">
                  <span>Attachments / Evidence</span>
                  <AttachmentUploader
                    recordId={edit?.id}
                    sample={sample}
                    attachments={modalAttachments}
                    onChange={setModalAttachments}
                  />
                </div>
              )}

              <div className="modal-footer">
                <span className="modal-note">
                  {sample 
                    ? 'Preview changes last for this session.'
                    : 'Securely saved to your private workspace.'}
                </span>
                {edit?.id && ['action', 'feedback', 'meeting', 'escalation', 'discussion'].includes(modal || '') && (
                  archiveTarget?.id === edit.id ? (
                    <span className="archive-confirm" role="group" aria-label="Confirm archive">
                      <span>Archive this {modal}?</span>
                      <button type="button" className="btn-secondary danger" disabled={busy} onClick={() => void archiveRecord(edit)}>{busy ? 'Archiving...' : 'Confirm'}</button>
                      <button type="button" className="btn-secondary" disabled={busy} onClick={() => setArchiveTarget(null)}>Cancel</button>
                    </span>
                  ) : (
                    <button type="button" className="btn-secondary danger" disabled={busy} onClick={() => setArchiveTarget(edit)}>Archive</button>
                  )
                )}
                <button className="btn-primary" disabled={busy || (!sample && !loaded)}>
                  {busy ? 'Saving...' : modal === 'discussion' ? 'Save discussion point' : `Save ${modal}`}
                  <ArrowRight size={15} />
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Toast Notification */}
      {loadError && <div role="alert" className="toast">{loadError} <button onClick={()=>window.location.reload()}>Retry</button></div>}
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          <span>{toast}</span>
          <button onClick={() => setToast('')} aria-label="Dismiss">
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
