'use client'

import { usePathname } from 'next/navigation'
import type { ModuleSubmenuProps } from '@/lib/modules/submenu-types'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/components/ui/sidebar'
import { LayoutDashboard, BookOpen, Clock, Bot } from 'lucide-react'

const menuItems = [
  { label: 'Dashboard', path: '/study-pal/dashboard', icon: LayoutDashboard },
  { label: 'Assignments', path: '/study-pal/assignments', icon: BookOpen },
  { label: 'Study Sessions', path: '/study-pal/study-sessions', icon: Clock },
  { label: 'AI Assistant', path: '/study-pal/ai-assistant', icon: Bot },
]

export default function StudyPalSubmenu({ moduleId, module }: ModuleSubmenuProps) {
  const pathname = usePathname()

  return (
    <SidebarGroup>
      <SidebarGroupContent>
        <SidebarMenu>
          {menuItems.map((item) => (
            <SidebarMenuItem key={item.path}>
              <SidebarMenuButton
                asChild
                isActive={pathname === item.path || (item.path === '/study-pal/dashboard' && pathname === '/study-pal')}
              >
                <a href={item.path} className="flex items-center">
                  <item.icon className="mr-2 size-4" />
                  <span>{item.label}</span>
                </a>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
