import type { CSSProperties, ReactNode } from 'react'
import {
  Sparkles, Gem, BookOpen, PenLine, Target, Rocket, CircleCheck, Hourglass,
  MessageCircle, Brain, Lock, ClipboardList, PartyPopper, Flame, CalendarDays,
  FileText, Ruler, FlaskConical, Dna, CircleHelp, Globe, Languages, Gift,
  RefreshCw, Puzzle, CircleX, TriangleAlert, ThumbsUp, Ban, Zap, Trophy,
  Settings, Hand, ChartColumn, Timer, Briefcase, Laptop, Palette,
  GraduationCap, Smartphone, Check, Star, Dumbbell, LockKeyhole, House, Menu,
  LogOut, Paperclip, User, Bot, Send, Bell, BellOff, Lightbulb, CreditCard,
  Tv, Mail, Save, Wrench, Award,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

// Emoji (sans le sélecteur de variation) -> icône
const MAP: Record<string, LucideIcon> = {
  '✨': Sparkles, '💎': Gem, '📚': BookOpen, '📝': PenLine, '🎯': Target,
  '🚀': Rocket, '✅': CircleCheck, '⏳': Hourglass, '💬': MessageCircle,
  '🧠': Brain, '🔒': Lock, '📋': ClipboardList, '🎉': PartyPopper,
  '🔥': Flame, '📅': CalendarDays, '📄': FileText, '📐': Ruler,
  '⚗': FlaskConical, '🧬': Dna, '🤔': CircleHelp, '🌍': Globe,
  '🗣': Languages, '🎁': Gift, '🔄': RefreshCw, '🧩': Puzzle, '❌': CircleX,
  '⚠': TriangleAlert, '👍': ThumbsUp, '🚫': Ban, '⚡': Zap, '🏆': Trophy,
  '⚙': Settings, '👋': Hand, '📊': ChartColumn, '⏱': Timer, '💼': Briefcase,
  '💻': Laptop, '🎨': Palette, '🎓': GraduationCap, '📱': Smartphone,
  '✓': Check, '⭐': Star, '💪': Dumbbell, '🔐': LockKeyhole, '🏠': House,
  '☰': Menu, '🚪': LogOut, '📎': Paperclip, '👤': User, '🤖': Bot, '➤': Send,
  '🔔': Bell, '🔕': BellOff, '💡': Lightbulb, '💳': CreditCard, '📺': Tv,
  '📧': Mail, '💾': Save, '🔧': Wrench, '💯': Award,
}

const clean = (e: string) => e.replace(/\uFE0F/g, '')

type EmojiProps = {
  e: string
  size?: number | string
  style?: CSSProperties
}

/** Affiche l'icône correspondant à un emoji (ou l'emoji lui-même s'il n'est pas connu). */
export function Emoji({ e, size = '1.1em', style }: EmojiProps) {
  const Icon = MAP[clean(e)]
  if (!Icon) return <>{e}</>
  return (
    <Icon
      size={size}
      strokeWidth={2.1}
      aria-hidden="true"
      style={{ verticalAlign: '-0.18em', flexShrink: 0, ...style }}
    />
  )
}

const PATTERN = new RegExp(
  '(' +
    Object.keys(MAP)
      .sort((a, b) => b.length - a.length)
      .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\uFE0F?')
      .join('|') +
    ')',
  'g'
)

/** Remplace tous les emojis d'un texte par des icônes (les textes en base restent inchangés). */
export function Rich({ children }: { children?: ReactNode }) {
  if (typeof children !== 'string') return <>{children}</>
  const parts = children.split(PATTERN)
  return (
    <>
      {parts.map((part, i) =>
        MAP[clean(part)] ? <Emoji key={i} e={part} /> : part
      )}
    </>
  )
}

export default Emoji
