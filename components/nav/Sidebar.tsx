'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { motion } from 'framer-motion';
import { LayoutDashboard, FileText, Search, Activity, Edit3, BookOpen, Briefcase, Users, FileCheck, CreditCard, PieChart, AlertCircle, ShieldCheck, BarChart4, Box, Network, Globe, Lock, SlidersHorizontal, LogOut, Sparkles } from 'lucide-react';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

interface SidebarProps {
  userName: string;
  firmName: string;
  userEmail: string;
  userRole: string;
  collapsed?: boolean;
  onToggleAssistant?: () => void;
}

const navItems: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { href: '/matters', label: 'Matters & Cases', icon: <Briefcase className="w-4 h-4" /> },
  { href: '/documents', label: 'Document Hub', icon: <FileText className="w-4 h-4" /> },
  { href: '/workflows', label: 'Workflows', icon: <Network className="w-4 h-4" /> },
  { href: '/billing', label: 'Financials', icon: <CreditCard className="w-4 h-4" /> },
  { href: '/trust', label: 'Trust Accounting', icon: <ShieldCheck className="w-4 h-4" /> },
  { href: '/intake', label: 'Client Intake', icon: <Users className="w-4 h-4" /> },
  { href: '/conflicts', label: 'Conflicts Check', icon: <AlertCircle className="w-4 h-4" /> },
  { href: '/compliance', label: 'Compliance & GDPR', icon: <Lock className="w-4 h-4" /> },
  { href: '/analytics', label: 'Firm Analytics', icon: <BarChart4 className="w-4 h-4" /> },
];

export default function Sidebar({ userName, firmName, userEmail, userRole, collapsed = false, onToggleAssistant }: SidebarProps) {
  const pathname = usePathname();

  function isActive(href: string): boolean {
    if (href === '/dashboard') return pathname === '/dashboard';
    return pathname.startsWith(href);
  }

  return (
    <aside className={`${collapsed ? 'w-[80px]' : 'w-[260px]'} h-screen bg-[#0A0F1C] flex flex-col shrink-0 transition-all duration-300 relative border-r border-white/5`}>
      {/* Background Glow */}
      <div className="absolute top-0 left-0 right-0 h-64 bg-gradient-to-b from-indigo-500/10 to-transparent pointer-events-none" />

      {/* Brand Header */}
      <div className="h-20 flex items-center px-6 border-b border-white/5 relative z-10">
        <Link href="/dashboard" className="flex items-center gap-3 w-full">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0">
            <Box className="w-4 h-4 text-white" />
          </div>
          {!collapsed && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex-1 min-w-0">
              <h1 className="text-white font-extrabold text-lg tracking-tight">LexAI</h1>
              <p className="text-indigo-200/60 text-[10px] font-bold uppercase tracking-widest truncate leading-none mt-0.5">{firmName}</p>
            </motion.div>
          )}
        </Link>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto hide-scrollbar py-6 px-3 space-y-1 relative z-10">
        {!collapsed && <p className="px-3 text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-3">Core Modules</p>}
        {navItems.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-all group relative overflow-hidden ${
                active ? 'text-white' : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
              title={collapsed ? item.label : undefined}
            >
              {active && (
                <motion.div layoutId="sidebar-active" className="absolute inset-0 bg-indigo-500/10 rounded-xl" />
              )}
              {active && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-1/2 bg-indigo-500 rounded-r-full shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
              )}
              <span className={`relative z-10 transition-colors ${active ? 'text-indigo-400' : 'text-slate-500 group-hover:text-slate-300'}`}>
                {item.icon}
              </span>
              {!collapsed && <span className="relative z-10">{item.label}</span>}
            </Link>
          );
        })}

        {!collapsed && <div className="my-6 border-t border-white/5 mx-3" />}
        
        {/* Ask AI Button */}
        <button
          onClick={onToggleAssistant}
          className="w-full relative group overflow-hidden rounded-xl bg-slate-800/50 hover:bg-slate-800 border border-white/5 p-3 text-left transition-all mt-4"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/10 to-purple-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'} relative z-10`}>
            <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
            {!collapsed && (
              <div>
                <p className="text-sm font-bold text-white leading-none">LexAI Assistant</p>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mt-1.5">Cmd + J to open</p>
              </div>
            )}
          </div>
        </button>
      </div>

      {/* User Profile */}
      <div className="p-4 border-t border-white/5 relative z-10">
        <div className="flex items-center gap-3 p-2 rounded-xl bg-slate-800/30 border border-white/5">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center shrink-0">
            <span className="text-sm font-black text-indigo-400">
              {userName.charAt(0).toUpperCase()}
            </span>
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-white truncate leading-none">{userName}</p>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1 truncate">{userRole}</p>
            </div>
          )}
          {!collapsed && (
            <button
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="p-1.5 text-slate-500 hover:text-white hover:bg-white/10 rounded-lg transition-colors shrink-0"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
