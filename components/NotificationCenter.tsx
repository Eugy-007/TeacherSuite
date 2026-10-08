import React, { useState } from 'react';
import { X, Bell, Check, Trash2, ExternalLink, Image as ImageIcon, BookOpen, GraduationCap, CheckCircle, MessageSquare, ChevronDown, ChevronUp, Layers, CheckCheck, Sparkles, UserCheck, AlertTriangle, Award, RotateCcw, FileText } from 'lucide-react';
import { AppNotification } from '../types';

interface NotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onDelete: (id: string) => void;
  isDark: boolean;
  onEnablePush?: () => Promise<void>;
  isPushEnabled?: boolean;
  onNavigate?: (url: string) => void;
  onOpenAdminPortal?: () => void;
  onOpenRevision?: (notification: AppNotification) => void;
  theme?: import('../themes').ThemeColors;
}

export function isRevisionRequestedNotification(notif?: AppNotification | { title?: string; message?: string; actionType?: string }): boolean {
  if (!notif) return false;
  const actionType = notif.actionType || '';
  const title = (notif.title || '').toLowerCase();
  const message = (notif.message || '').toLowerCase();
  return (
    actionType === 'plan_rejected' ||
    title.includes('revision') ||
    message.includes('needs revision') ||
    message.includes('requires revision') ||
    message.includes('revisions requested')
  );
}

function getRelativeTime(dateString: string) {
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const timeMs = new Date(dateString).getTime();
  const deltaDays = Math.round((timeMs - Date.now()) / (1000 * 3600 * 24));
  const deltaHours = Math.round((timeMs - Date.now()) / (1000 * 3600));
  const deltaMinutes = Math.round((timeMs - Date.now()) / (1000 * 60));
  
  if (Math.abs(deltaDays) >= 1) return rtf.format(deltaDays, 'day');
  if (Math.abs(deltaHours) >= 1) return rtf.format(deltaHours, 'hour');
  if (Math.abs(deltaMinutes) >= 1) return rtf.format(deltaMinutes, 'minute');
  return "Just now";
}

function getNotificationIcon(title: string, actionType?: string, isDark?: boolean) {
  if (actionType === 'plan_submitted') return <FileText size={20} className={isDark ? "text-cyan-400" : "text-cyan-600"} />;
  if (actionType === 'plan_approved') return <CheckCircle size={20} className={isDark ? "text-emerald-400" : "text-emerald-600"} />;
  if (actionType === 'plan_rejected') return <AlertTriangle size={20} className={isDark ? "text-amber-400" : "text-amber-600"} />;
  if (actionType === 'plan_revoked') return <RotateCcw size={20} className={isDark ? "text-orange-400" : "text-orange-600"} />;
  if (actionType === 'school_notice') return <Award size={20} className={isDark ? "text-indigo-400" : "text-indigo-600"} />;
  if (actionType === 'BEHAVIOUR_INCIDENT') return <AlertTriangle size={20} className={isDark ? "text-rose-400" : "text-rose-600"} />;
  if (actionType === 'BEHAVIOUR_FEEDBACK') return <CheckCircle size={20} className={isDark ? "text-cyan-400" : "text-cyan-600"} />;
  if (actionType === 'quiz_completed' || title.includes('Completed')) return <CheckCircle size={20} className={isDark ? "text-emerald-400" : "text-emerald-600"} />;
  if (title.includes('Homework') || actionType === 'quiz_joined') return <BookOpen size={20} className={isDark ? "text-indigo-400" : "text-indigo-600"} />;
  if (title.includes('Message')) return <MessageSquare size={20} className={isDark ? "text-blue-400" : "text-blue-600"} />;
  return <Bell size={20} className={isDark ? "text-[#00c0f3]" : "text-indigo-600"} />;
}

interface GroupedNotificationItem {
  id: string;
  title: string;
  assignmentTitle: string;
  type: 'assignment_summary' | 'single';
  notifications: AppNotification[];
  unreadCount: number;
  latestTimestamp: string;
  completionsCount: number;
  averageScore?: number;
  students: {
    id: string;
    name: string;
    score?: string;
    time: string;
    read: boolean;
    link?: string;
  }[];
}

function processNotifications(notifications: AppNotification[]): GroupedNotificationItem[] {
  // 1. Deduplicate identical notifications created within the same 5-minute window
  const uniqueNotifications: AppNotification[] = [];
  const seenKeys = new Set<string>();

  for (const n of notifications) {
    const key = `${n.title}_${n.message}_${Math.floor(new Date(n.createdAt).getTime() / (1000 * 60 * 5))}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      uniqueNotifications.push(n);
    }
  }

  // 2. Group assignment submission notifications by assignment topic
  const groupedMap = new Map<string, AppNotification[]>();
  const standalone: AppNotification[] = [];

  for (const n of uniqueNotifications) {
    const isSubmission = n.actionType === 'quiz_completed' || n.title.includes('Completed') || n.message.includes('completed');
    if (isSubmission) {
      const match = n.message.match(/completed\s+(.*?)\s+(with|for|at)/i) || n.message.match(/completed\s+(.*)/i);
      const assignmentTitle = match ? match[1].trim() : n.title;

      if (!groupedMap.has(assignmentTitle)) {
        groupedMap.set(assignmentTitle, []);
      }
      groupedMap.get(assignmentTitle)!.push(n);
    } else {
      standalone.push(n);
    }
  }

  const result: GroupedNotificationItem[] = [];

  groupedMap.forEach((items, assignmentTitle) => {
    if (items.length === 1) {
      const n = items[0];
      result.push({
        id: n.id,
        title: n.title,
        assignmentTitle: assignmentTitle,
        type: 'single',
        notifications: [n],
        unreadCount: n.read ? 0 : 1,
        latestTimestamp: n.createdAt,
        completionsCount: 1,
        students: []
      });
    } else {
      let totalScores = 0;
      let scoreCount = 0;
      const students = items.map(n => {
        const scoreMatch = n.message.match(/score of\s+([0-9]+\/[0-9]+)/i);
        const nameMatch = n.message.match(/^(.*?)\s+completed/i);
        const name = nameMatch ? nameMatch[1].trim() : 'Student';
        const scoreStr = scoreMatch ? scoreMatch[1] : undefined;

        if (scoreStr) {
          const [got, max] = scoreStr.split('/').map(Number);
          if (!isNaN(got) && !isNaN(max) && max > 0) {
            totalScores += (got / max) * 100;
            scoreCount++;
          }
        }

        return {
          id: n.id,
          name: name,
          score: scoreStr,
          time: n.createdAt,
          read: !!n.read,
          link: n.link
        };
      });

      const unreadCount = items.filter(n => !n.read).length;
      const latestTs = items.reduce((max, n) => new Date(n.createdAt).getTime() > new Date(max).getTime() ? n.createdAt : max, items[0].createdAt);

      result.push({
        id: `group_${assignmentTitle.replace(/\s+/g, '_')}`,
        title: assignmentTitle,
        assignmentTitle: assignmentTitle,
        type: 'assignment_summary',
        notifications: items,
        unreadCount: unreadCount,
        latestTimestamp: latestTs,
        completionsCount: items.length,
        averageScore: scoreCount > 0 ? Math.round(totalScores / scoreCount) : undefined,
        students: students
      });
    }
  });

  for (const n of standalone) {
    result.push({
      id: n.id,
      title: n.title,
      assignmentTitle: '',
      type: 'single',
      notifications: [n],
      unreadCount: n.read ? 0 : 1,
      latestTimestamp: n.createdAt,
      completionsCount: 0,
      students: []
    });
  }

  return result.sort((a, b) => new Date(b.latestTimestamp).getTime() - new Date(a.latestTimestamp).getTime());
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onDelete,
  isDark,
  onEnablePush,
  isPushEnabled,
  onNavigate,
  onOpenAdminPortal,
  onOpenRevision,
  theme
}: NotificationCenterProps) => {
  const [activeTab, setActiveTab] = useState<'all' | 'unread' | 'submissions' | 'updates'>('all');
  const [isGrouped, setIsGrouped] = useState<boolean>(true);
  const [expandedGroupIds, setExpandedGroupIds] = useState<string[]>([]);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  React.useEffect(() => {
    if (isOpen && typeof Notification !== 'undefined') {
      setNotificationPermission(Notification.permission);
    }
  }, [isOpen]);

  const handleEnablePush = () => {
    if (onEnablePush) {
      onEnablePush();
      setTimeout(() => {
        if (typeof Notification !== 'undefined') {
          setNotificationPermission(Notification.permission);
        }
      }, 2000);
    }
  };

  const toggleGroupExpand = (groupId: string) => {
    setExpandedGroupIds(prev => 
      prev.includes(groupId) ? prev.filter(id => id !== groupId) : [...prev, groupId]
    );
  };

  const handleMarkGroupRead = (groupedItem: GroupedNotificationItem) => {
    groupedItem.notifications.forEach(n => {
      if (!n.read) onMarkAsRead(n.id);
    });
  };

  const unreadCount = notifications.filter(n => !n.read).length;
  const processedGroups = processNotifications(notifications);

  // Filter logic
  const filteredGroups = processedGroups.filter(item => {
    if (activeTab === 'unread') return item.unreadCount > 0;
    if (activeTab === 'submissions') return item.type === 'assignment_summary' || item.title.includes('Completed');
    if (activeTab === 'updates') return item.type === 'single' && !item.title.includes('Completed');
    return true;
  });

  const filteredFlatNotifications = notifications.filter(n => {
    if (activeTab === 'unread') return !n.read;
    if (activeTab === 'submissions') return n.actionType === 'quiz_completed' || n.title.includes('Completed');
    if (activeTab === 'updates') return n.title.includes('Homework') || n.title.includes('Message') || isRevisionRequestedNotification(n) || (n.actionType && n.actionType.includes('plan'));
    return true;
  });

  return (
    <div 
      className={`fixed inset-0 z-40 transition-all duration-300 ${isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
      style={{ zIndex: 9999 }}
    >
      {/* Backdrop overlay */}
      <div 
        className={`absolute inset-0 transition-opacity duration-300 ${isDark ? 'bg-black/60 backdrop-blur-md' : 'bg-[#0f172a]/20 backdrop-blur-sm'}`}
        onClick={onClose}
      />
      
      {/* Slide-over panel */}
      <div 
        className={`fixed inset-y-0 right-0 z-50 w-full max-w-md shadow-2xl transition-transform duration-300 ease-out transform ${isOpen ? 'translate-x-0' : 'translate-x-full'} flex flex-col ${theme ? `${theme.cardBg} ${theme.cardBorder}` : (isDark ? 'bg-[#080a10]/95 border-[#1e243d]' : 'bg-white/95 border-[#e1e7f0]')} backdrop-blur-xl border-l`}
      >
        
        {/* Header */}
        <div className={`px-6 pt-5 pb-0 border-b ${theme ? theme.cardBorder : (isDark ? 'border-[#1e243d]' : 'border-[#e1e7f0]')}`}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-xl ${isDark ? 'bg-[#456ef4]/10 text-[#00c0f3]' : 'bg-indigo-50 text-indigo-600'}`}>
                <Bell size={20} />
              </div>
              <div>
                <h2 className={`font-bold text-xl leading-tight ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>Notifications</h2>
                <p className={`text-xs ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>
                  {unreadCount} unread message{unreadCount !== 1 ? 's' : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsGrouped(!isGrouped)}
                className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border transition-all flex items-center gap-1 ${
                  isGrouped
                    ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30'
                    : (isDark ? 'bg-[#111422] text-slate-400 border-slate-800' : 'bg-slate-100 text-slate-600 border-slate-200')
                }`}
                title={isGrouped ? "Switch to Flat View" : "Group by Assignment"}
              >
                <Layers size={13} /> {isGrouped ? 'Grouped' : 'List'}
              </button>
              {unreadCount > 0 && (
                <button 
                  onClick={onMarkAllAsRead}
                  className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-colors ${isDark ? 'text-[#00c0f3] hover:bg-[#456ef4]/10' : 'text-indigo-600 hover:bg-indigo-50'}`}
                >
                  Mark all read
                </button>
              )}
              <button 
                onClick={onClose}
                className={`p-2 rounded-lg transition-colors ${isDark ? 'text-[#94a3b8] hover:bg-[#111422] hover:text-white' : 'text-[#64748b] hover:bg-[#f6f8fc] hover:text-[#0f172a]'}`}
              >
                <X size={20} />
              </button>
            </div>
          </div>
          
          {/* Tabs */}
          <div className="flex items-center gap-4 border-b border-transparent overflow-x-auto custom-scrollbar">
            {[
              { id: 'all', label: 'All' },
              { id: 'unread', label: 'Unread', badge: unreadCount },
              { id: 'submissions', label: 'Submissions' },
              { id: 'updates', label: 'Updates' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`pb-3 px-1 text-sm font-semibold whitespace-nowrap transition-colors relative flex items-center gap-1.5 ${
                  activeTab === tab.id 
                    ? (isDark ? 'text-white' : 'text-[#0f172a]') 
                    : (isDark ? 'text-[#64748b] hover:text-[#94a3b8]' : 'text-[#64748b] hover:text-[#475569]')
                }`}
              >
                {tab.label}
                {!!tab.badge && tab.badge > 0 && (
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${activeTab === tab.id ? (isDark ? 'bg-[#456ef4]/20 text-[#00c0f3]' : 'bg-indigo-100 text-indigo-700') : (isDark ? 'bg-[#1e243d] text-[#94a3b8]' : 'bg-slate-100 text-slate-500')}`}>
                    {tab.badge}
                  </span>
                )}
                {activeTab === tab.id && (
                  <div className={`absolute bottom-0 left-0 right-0 h-0.5 rounded-t-full ${isDark ? 'bg-[#00c0f3]' : 'bg-indigo-600'}`} />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Push Notification Promo Banner */}
        {(!isPushEnabled || notificationPermission !== 'granted') && onEnablePush && (
          <div className={`mx-4 my-2 p-3 rounded-xl border ${isDark ? 'bg-[#456ef4]/10 border-[#456ef4]/20' : 'bg-indigo-50 border-indigo-100'} flex items-start gap-3 animate-in slide-in-from-top-2`}>
            <div className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${isDark ? 'bg-[#00c0f3]/20 text-[#00c0f3]' : 'bg-indigo-100 text-indigo-600'}`}>
              <Bell size={16} />
            </div>
            <div className="flex-1">
              <h4 className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-indigo-900'}`}>Stay Updated</h4>
              <p className={`text-xs mt-0.5 mb-2 leading-relaxed ${isDark ? 'text-indigo-200/70' : 'text-indigo-700/80'}`}>
                {notificationPermission === 'denied' 
                  ? 'Push notifications are blocked in your browser settings. Unblock to receive alerts when students start quizzes.' 
                  : 'Enable push notifications to be alerted the moment students complete an assignment!'}
              </p>
              {notificationPermission !== 'denied' && (
                <button 
                  onClick={handleEnablePush}
                  className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-colors ${isDark ? 'bg-[#00c0f3] text-white hover:bg-[#00c0f3]/90' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}
                >
                  Enable Push
                </button>
              )}
            </div>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-3">
          {isGrouped ? (
            filteredGroups.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full px-6 text-center animate-in fade-in zoom-in duration-300">
                <div className={`p-4 rounded-full mb-4 ${isDark ? 'bg-[#111422] text-[#475569]' : 'bg-[#f6f8fc] text-[#cbd5e1]'}`}>
                  <Bell size={32} />
                </div>
                <h3 className={`font-semibold mb-1 ${isDark ? 'text-white' : 'text-[#0f172a]'}`}>
                  {activeTab === 'unread' ? "You're all caught up!" : "No notifications yet"}
                </h3>
                <p className={`text-sm ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>
                  {activeTab === 'unread' ? "You have no unread notifications right now." : "When students submit assignments or updates arrive, they'll show up here."}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {filteredGroups.map(group => {
                  const isExpanded = expandedGroupIds.includes(group.id);

                  if (group.type === 'assignment_summary') {
                    return (
                      <div
                        key={group.id}
                        className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                          group.unreadCount > 0
                            ? (theme ? `${theme.cardBg} ${theme.cardBorder} shadow-lg` : (isDark ? 'bg-[#111422] border-indigo-500/30 shadow-lg shadow-indigo-500/5' : 'bg-white border-indigo-200 shadow-md'))
                            : (theme ? `${theme.inputBg} ${theme.cardBorder}` : (isDark ? 'bg-[#0b0e17] border-slate-800/80' : 'bg-slate-50/80 border-slate-200'))
                        }`}
                      >
                        {/* Group Summary Header */}
                        <div 
                          onClick={() => toggleGroupExpand(group.id)}
                          className="p-4 cursor-pointer hover:bg-slate-500/5 transition-colors flex items-start justify-between gap-3"
                        >
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <div className={`p-2.5 rounded-xl shrink-0 mt-0.5 ${isDark ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'}`}>
                              <CheckCircle size={20} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-indigo-500/15 text-indigo-400 border border-indigo-500/20">
                                  {group.completionsCount} Submissions
                                </span>
                                {group.averageScore !== undefined && (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                                    Avg: {group.averageScore}%
                                  </span>
                                )}
                                {group.unreadCount > 0 && (
                                  <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                                )}
                              </div>
                              <h4 className={`font-bold text-sm leading-snug line-clamp-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                {group.title}
                              </h4>
                              <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                Latest submission {getRelativeTime(group.latestTimestamp)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {group.unreadCount > 0 && (
                              <button
                                onClick={(e) => { e.stopPropagation(); handleMarkGroupRead(group); }}
                                className="p-1.5 rounded-lg text-xs font-semibold opacity-70 hover:opacity-100 hover:bg-indigo-500/10 text-indigo-400 transition"
                                title="Mark Group as Read"
                              >
                                <CheckCheck size={16} />
                              </button>
                            )}
                            <button className="p-1 opacity-60">
                              {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                            </button>
                          </div>
                        </div>

                        {/* Expandable Student Accordion List */}
                        {isExpanded && (
                          <div className={`border-t px-4 py-3 space-y-2.5 ${isDark ? 'border-slate-800/80 bg-[#080a10]' : 'border-slate-200 bg-slate-100/50'}`}>
                            <div className="flex items-center justify-between text-xs font-bold opacity-60 mb-1">
                              <span>Student</span>
                              <span>Score / Time</span>
                            </div>
                            {group.students.map(student => (
                              <div
                                key={student.id}
                                className={`p-2.5 rounded-xl border flex items-center justify-between gap-3 text-xs transition-colors ${
                                  !student.read
                                    ? (isDark ? 'bg-[#111422] border-indigo-500/20 text-white' : 'bg-white border-indigo-200 text-slate-900')
                                    : (isDark ? 'bg-transparent border-transparent text-slate-400' : 'bg-transparent border-transparent text-slate-600')
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                  <UserCheck size={14} className="text-emerald-400 shrink-0" />
                                  <span className="font-bold truncate">{student.name}</span>
                                </div>
                                <div className="flex items-center gap-3 shrink-0">
                                  {student.score && (
                                    <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-extrabold text-[11px]">
                                      {student.score}
                                    </span>
                                  )}
                                  <span className="opacity-50 text-[10px]">
                                    {getRelativeTime(student.time)}
                                  </span>
                                  {student.link && (
                                    <a
                                      href={student.link}
                                      onClick={(e) => {
                                        if (onNavigate) {
                                          e.preventDefault();
                                          onNavigate(student.link!);
                                        }
                                      }}
                                      className="p-1 text-indigo-400 hover:text-indigo-300"
                                      title="View Student Results"
                                    >
                                      <ExternalLink size={13} />
                                    </a>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  }

                  // Single item in Grouped View
                  const singleNotif = group.notifications[0];
                  return (
                    <div 
                      key={singleNotif.id} 
                      className={`p-4 rounded-2xl transition-all duration-200 relative group border cursor-pointer hover:shadow-lg hover:-translate-y-0.5 ${
                        !singleNotif.read 
                          ? (isDark ? 'bg-[#111422] border-[#1e243d] hover:border-[#456ef4]/30' : 'bg-white border-[#e1e7f0] shadow-sm hover:border-indigo-200') 
                          : (isDark ? 'bg-[#0b0e17] border-slate-800/80 hover:bg-[#111422]/50' : 'bg-slate-50/80 border-slate-200 hover:bg-slate-100')
                      }`}
                      onClick={() => {
                        if (!singleNotif.read) onMarkAsRead(singleNotif.id);
                        if (isRevisionRequestedNotification(singleNotif)) {
                          onClose();
                          if (onOpenRevision) {
                            onOpenRevision(singleNotif);
                          } else if (onNavigate) {
                            onNavigate(singleNotif.link || `/?mode=planner`);
                          }
                        } else if (onNavigate && singleNotif.link) {
                          onClose();
                          onNavigate(singleNotif.link);
                        }
                      }}
                    >
                      {!singleNotif.read && (
                        <div className="absolute top-5 left-3 w-2 h-2 rounded-full bg-[#456ef4] shadow-[0_0_8px_rgba(69,110,244,0.6)]" />
                      )}
                      <div className="pl-4 flex gap-3.5">
                        <div className={`mt-0.5 shrink-0 flex items-center justify-center ${isDark ? 'text-white' : 'text-slate-800'}`}>
                           {getNotificationIcon(singleNotif.title, singleNotif.actionType, isDark)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-start mb-1 gap-2">
                            <h4 className={`font-bold text-sm leading-snug truncate ${isDark ? 'text-[#e2e8f0]' : 'text-[#1e293b]'}`}>
                              {singleNotif.title}
                            </h4>
                            <span className={`text-[11px] font-medium whitespace-nowrap mt-0.5 ${isDark ? 'text-[#64748b]' : 'text-[#94a3b8]'}`}>
                              {getRelativeTime(singleNotif.createdAt)}
                            </span>
                          </div>
                          <p className={`text-xs mb-2 leading-relaxed ${isDark ? 'text-[#94a3b8]' : 'text-[#475569]'}`}>
                            {singleNotif.message}
                          </p>
                          
                          {isRevisionRequestedNotification(singleNotif) && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!singleNotif.read) onMarkAsRead(singleNotif.id);
                                onClose();
                                if (onOpenRevision) {
                                  onOpenRevision(singleNotif);
                                } else if (onNavigate) {
                                  onNavigate(singleNotif.link || `/?mode=planner`);
                                }
                              }}
                              className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-400 hover:to-orange-500 text-white shadow-md shadow-amber-500/25 hover:scale-105 transition-all active:scale-95 cursor-pointer"
                            >
                              <RotateCcw size={13} className="animate-spin-slow" /> Open & Revise Lesson Plan
                            </button>
                          )}

                          {singleNotif.actionType === 'plan_submitted' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!singleNotif.read) onMarkAsRead(singleNotif.id);
                                onClose();
                                if (onOpenAdminPortal) onOpenAdminPortal();
                              }}
                              className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-black shadow-md shadow-emerald-500/20 hover:scale-105 transition-all active:scale-95"
                            >
                              <CheckCircle size={13} /> Inspect & Vet Plan
                            </button>
                          )}

                          {singleNotif.actionType === 'BEHAVIOUR_INCIDENT' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!singleNotif.read) onMarkAsRead(singleNotif.id);
                                onClose();
                                if (onNavigate && singleNotif.link) {
                                  onNavigate(singleNotif.link);
                                } else if (onOpenAdminPortal) {
                                  onOpenAdminPortal();
                                }
                              }}
                              className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow-md shadow-rose-500/20 hover:scale-105 transition-all active:scale-95"
                            >
                              <AlertTriangle size={13} /> Review Incident & Direct
                            </button>
                          )}

                          {singleNotif.actionType === 'BEHAVIOUR_FEEDBACK' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!singleNotif.read) onMarkAsRead(singleNotif.id);
                                onClose();
                                if (onNavigate && singleNotif.link) {
                                  onNavigate(singleNotif.link);
                                }
                              }}
                              className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white shadow-md shadow-cyan-500/20 hover:scale-105 transition-all active:scale-95"
                            >
                              <CheckCircle size={13} /> View Headteacher Directive
                            </button>
                          )}

                          {singleNotif.link && !['plan_submitted', 'BEHAVIOUR_INCIDENT', 'BEHAVIOUR_FEEDBACK'].includes(singleNotif.actionType || '') && (
                            <a 
                              href={singleNotif.link} 
                              target={onNavigate ? undefined : "_blank"} 
                              rel={onNavigate ? undefined : "noopener noreferrer"}
                              className={`inline-flex items-center gap-1 text-[12px] font-semibold px-2.5 py-1 rounded-lg transition-colors ${isDark ? 'bg-[#1e243d]/50 text-[#00c0f3] hover:bg-[#1e243d]' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'}`}
                              onClick={(e) => {
                                if (onNavigate) {
                                  e.preventDefault();
                                  onClose();
                                  onNavigate(singleNotif.link!);
                                } else {
                                  e.stopPropagation();
                                }
                              }}
                            >
                              <ExternalLink size={13} /> View Details
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            /* Flat Timeline View */
            filteredFlatNotifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full px-6 text-center">
                <p className={`text-sm ${isDark ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>
                  No notifications match your current filter.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {filteredFlatNotifications.map((notification) => (
                  <div 
                    key={notification.id} 
                    className={`p-4 rounded-xl transition-all duration-200 relative group border cursor-pointer hover:shadow-lg hover:-translate-y-0.5 ${
                      !notification.read 
                        ? (isDark ? 'bg-[#111422] border-[#1e243d] hover:border-[#456ef4]/30' : 'bg-white border-[#e1e7f0] shadow-sm hover:border-indigo-200') 
                        : (isDark ? 'bg-transparent border-transparent hover:bg-[#111422]/50' : 'bg-transparent border-transparent hover:bg-slate-50')
                    }`}
                    onClick={() => {
                      if (!notification.read) onMarkAsRead(notification.id);
                      if (isRevisionRequestedNotification(notification)) {
                        onClose();
                        if (onOpenRevision) {
                          onOpenRevision(notification);
                        } else if (onNavigate) {
                          onNavigate(notification.link || `/?mode=planner`);
                        }
                      } else if (onNavigate && notification.link) {
                        onClose();
                        onNavigate(notification.link);
                      }
                    }}
                  >
                    {!notification.read && (
                      <div className="absolute top-5 left-3 w-2 h-2 rounded-full bg-[#456ef4] shadow-[0_0_8px_rgba(69,110,244,0.6)]" />
                    )}
                    <div className="pl-5 flex gap-4">
                      <div className={`mt-1 shrink-0 flex items-center justify-center ${isDark ? 'text-white' : 'text-slate-800'}`}>
                         {getNotificationIcon(notification.title, notification.actionType, isDark)}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-start mb-1 gap-2">
                          <h4 className={`font-semibold text-sm leading-snug ${isDark ? 'text-[#e2e8f0]' : 'text-[#1e293b]'}`}>
                            {notification.title}
                          </h4>
                          <span className={`text-[11px] font-medium whitespace-nowrap mt-0.5 ${isDark ? 'text-[#64748b]' : 'text-[#94a3b8]'}`}>
                            {getRelativeTime(notification.createdAt)}
                          </span>
                        </div>
                        <p className={`text-sm mb-3 leading-relaxed ${isDark ? 'text-[#94a3b8]' : 'text-[#475569]'}`}>
                          {notification.message}
                        </p>
                        
                        {isRevisionRequestedNotification(notification) && (
                          <div className="mb-3">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!notification.read) onMarkAsRead(notification.id);
                                onClose();
                                if (onOpenRevision) {
                                  onOpenRevision(notification);
                                } else if (onNavigate) {
                                  onNavigate(notification.link || `/?mode=planner`);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-400 hover:to-orange-500 text-white shadow-md shadow-amber-500/25 hover:scale-105 transition-all active:scale-95 cursor-pointer"
                            >
                              <RotateCcw size={13} className="animate-spin-slow" /> Open & Revise Lesson Plan
                            </button>
                          </div>
                        )}
                        
                        <div className="flex items-center justify-between">
                          {notification.link && (
                            <a 
                              href={notification.link} 
                              target={onNavigate ? undefined : "_blank"} 
                              rel={onNavigate ? undefined : "noopener noreferrer"}
                              className={`flex items-center gap-1.5 text-[13px] font-semibold px-3 py-1.5 rounded-lg transition-colors ${isDark ? 'bg-[#1e243d]/50 text-[#00c0f3] hover:bg-[#1e243d]' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'}`}
                              onClick={(e) => {
                                if (onNavigate) {
                                  e.preventDefault();
                                  onNavigate(notification.link!);
                                } else {
                                  e.stopPropagation();
                                }
                              }}
                            >
                              <ExternalLink size={14} /> View Details
                            </a>
                          )}
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            {!notification.read && (
                              <button 
                                onClick={(e) => { e.stopPropagation(); onMarkAsRead(notification.id); }}
                                className={`p-2 rounded-lg transition-colors ${isDark ? 'text-[#94a3b8] hover:text-emerald-400 hover:bg-emerald-400/10' : 'text-[#64748b] hover:text-emerald-600 hover:bg-emerald-50'}`}
                                title="Mark as read"
                              >
                                <Check size={16} />
                              </button>
                            )}
                            <button 
                              onClick={(e) => { e.stopPropagation(); onDelete(notification.id); }}
                              className={`p-2 rounded-lg transition-colors ${isDark ? 'text-[#94a3b8] hover:text-red-400 hover:bg-red-400/10' : 'text-[#64748b] hover:text-red-600 hover:bg-red-50'}`}
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};

