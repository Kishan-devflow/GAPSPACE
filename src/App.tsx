import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import QRCode from 'qrcode'
import {
  Bell, Building2, CalendarDays, CheckCircle2, ChevronRight, Clock3, DoorOpen,
  History, LayoutDashboard, LogOut, Menu, QrCode, Search,
  Settings, SlidersHorizontal, UserRound, Users, Zap, Wind,
  Monitor, Fan, X, ArrowLeft, MapPin, BarChart3, Plus, Download,
} from 'lucide-react'
import { Toaster, toast } from 'sonner'
import { setRememberSession, supabase } from './lib/supabase'
import type { Session } from '@supabase/supabase-js'
import { createRoom, deleteRoom, listRooms, RoomServiceError, updateRoom } from './services/roomService'
import type { Room, RoomInput, RoomStatus } from './services/roomService'

type Role = 'student' | 'admin'
type Profile = { id: string; full_name: string | null; role: Role; avatar_url?: string | null; email?: string | null; student_id?: string | null; department?: string | null; semester?: number | null }
type AuthState = { session: Session | null; profile: Profile | null; loading: boolean; refreshProfile: () => Promise<void> }
const AuthContext = createContext<AuthState | null>(null)
type Checkin = {
  id: string
  roomId: string
  checkInTime: string
  expectedCheckoutTime: string
  status: 'active' | 'completed'
}

const demoRooms: Room[] = [
  { id: '204', roomNumber: '204', building: 'A Block', floor: 2, capacity: 32, description: 'Bright, quiet study room with natural light.', hasSockets: true, hasFan: true, hasAc: true, hasWhiteboard: true, isBlocked: false, qrToken: 'GAP-204-DEMO', status: 'free', freeUntil: '12:30 PM', nextClass: 'Mathematics', nextClassTime: '12:30 PM', freeMinutes: 95 },
  { id: 'lab-3b', roomNumber: 'Lab 3B', building: 'Technology Block', floor: 3, capacity: 24, description: 'Computer lab suitable for collaborative project work.', hasSockets: true, hasFan: true, hasAc: true, hasWhiteboard: true, isBlocked: false, qrToken: 'GAP-LAB3B-DEMO', status: 'soon', nextClass: 'Web Development', nextClassTime: '11:15 AM', freeMinutes: 18 },
  { id: '110', roomNumber: '110', building: 'A Block', floor: 1, capacity: 40, description: 'Large classroom with flexible seating.', hasSockets: true, hasFan: true, hasAc: false, hasWhiteboard: true, isBlocked: false, qrToken: 'GAP-110-DEMO', status: 'occupied', nextClass: 'Physics', nextClassTime: 'Now', freeMinutes: 0 },
  { id: '301', roomNumber: '301', building: 'Science Block', floor: 3, capacity: 28, description: 'Quiet room near the science department.', hasSockets: true, hasFan: false, hasAc: true, hasWhiteboard: true, isBlocked: false, qrToken: 'GAP-301-DEMO', status: 'free', freeUntil: '1:00 PM', nextClass: 'Database Systems', nextClassTime: '1:00 PM', freeMinutes: 125 },
]

const formatTime = (date: Date) =>
  date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

function getStoredCheckin(): Checkin | null {
  try {
    return JSON.parse(localStorage.getItem('gapspace_checkin') || 'null')
  } catch {
    return null
  }
}

function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link className={`brand ${light ? 'brand-light' : ''}`} to="/">
      <span className="brand-mark"><DoorOpen size={20} /></span>
      <span>GapSpace</span>
    </Link>
  )
}

function Landing() {
  const nav = useNavigate()
  return (
    <div className="landing">
      <header className="landing-nav">
        <Brand />
        <nav className="landing-links">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#about">About</a>
        </nav>
        <div className="landing-actions">
          <Link className="btn btn-ghost" to="/login">Login</Link>
          <Link className="btn btn-primary" to="/register">Get Started</Link>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow"><span className="pulse-dot" /> Smart campus availability</div>
            <h1>Your Next Study Spot Is Just a <em>Click Away.</em></h1>
            <p>Find free classrooms, discover quiet study spaces, and make every college gap hour productive with GapSpace.</p>
            <div className="hero-actions">
              <button className="btn btn-primary btn-large" onClick={() => nav('/dashboard')}>
                Find a Free Room <ChevronRight size={18} />
              </button>
              <a className="btn btn-outline btn-large" href="#how">Explore How It Works</a>
            </div>
            <div className="trust-row">
              <span><CheckCircle2 size={16} /> Live availability</span>
              <span><CheckCircle2 size={16} /> QR check-in</span>
            </div>
          </div>

          <div className="hero-preview">
            <div className="preview-top">
              <div><span className="preview-label">Campus overview</span><strong>Friday, 9:10 AM</strong></div>
              <div className="preview-avatars"><span>AS</span><span>RK</span><span>+</span></div>
            </div>
            <div className="preview-grid">
              {demoRooms.slice(0, 3).map((room) => <MiniRoom key={room.id} room={room} />)}
            </div>
            <div className="preview-footer">
              <span><span className="status-dot free" /> 12 rooms available</span>
              <span>Updated just now</span>
            </div>
          </div>
        </section>

        <section className="problem-section" id="about">
          <div className="section-heading">
            <span>THE CAMPUS GAP</span>
            <h2>Stop Wasting Your Gap Hours.</h2>
          </div>
          <div className="problem-grid">
            {[
              ['01', 'Crowded Libraries', 'Searching for a seat wastes the time you could spend studying.'],
              ['02', 'Noisy Canteens', 'You want focus, but the busiest spaces make it difficult.'],
              ['03', 'Unavailable Rooms', 'Empty-looking classrooms may already be reserved or occupied.'],
              ['04', 'Wasted Study Time', 'Walking between buildings turns one gap hour into no gap hour.'],
            ].map(([number, title, text]) => (
              <article className="problem-card" key={number}>
                <span>{number}</span><h3>{title}</h3><p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="how-section" id="how">
          <div className="section-heading">
            <span>HOW IT WORKS</span>
            <h2>From free period to focus mode.</h2>
          </div>
          <div className="steps">
            {[
              [Search, 'Open GapSpace', 'See live room availability across campus.'],
              [MapPin, 'Discover Free Rooms', 'Filter by amenities, capacity, and building.'],
              [QrCode, 'Scan the QR Code', 'Confirm the room from the code outside.'],
              [CheckCircle2, 'Check In and Study', 'Reserve your spot and leave when class begins.'],
            ].map(([Icon, title, text]: any, i) => (
              <article className="step" key={title}>
                <div className="step-icon"><Icon size={22} /></div>
                <span>0{i + 1}</span><h3>{title}</h3><p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="features-section" id="features">
          <div className="section-heading">
            <span>EVERYTHING YOU NEED</span>
            <h2>A smarter way to use campus space.</h2>
          </div>
          <div className="feature-grid">
            {[
              [Clock3, 'Real-Time Availability', 'Know what is free before you leave your current class.'],
              [BarChart3, 'Free Duration Tracking', 'See exactly how long a room remains available.'],
              [QrCode, 'QR Code Check-In', 'A fast, secure confirmation at the classroom door.'],
              [Bell, 'Smart Class Warnings', 'Get notified before your study room is reclaimed.'],
              [Zap, 'Room Amenities', 'Filter for sockets, AC, fans, and whiteboards.'],
              [LogOut, 'Automatic Check-Out', 'Expired sessions release rooms safely.'],
            ].map(([Icon, title, text]: any) => (
              <article className="feature-card" key={title}>
                <div className="feature-icon"><Icon size={20} /></div>
                <h3>{title}</h3><p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="cta-section">
          <div>
            <span>START YOUR NEXT GAP HOUR</span>
            <h2>Turn Your Free Period Into<br />Productive Time.</h2>
          </div>
          <Link className="btn btn-light btn-large" to="/register">Get Started <ChevronRight size={18} /></Link>
        </section>
      </main>

      <footer>
        <Brand />
        <div className="footer-links"><a href="#about">About</a><a href="#features">Features</a><a href="#">Privacy</a><a href="#">Terms</a></div>
        <p>© 2026 GapSpace. Make every gap hour count.</p>
      </footer>
    </div>
  )
}

function MiniRoom({ room }: { room: Room }) {
  return (
    <article className="mini-room">
      <div className="mini-room-top"><strong>{room.roomNumber}</strong><span className={`status-dot ${room.status}`} /></div>
      <p>{room.building}</p>
      <div className="mini-status">
        {room.status === 'free' ? 'Free' : room.status === 'soon' ? 'Starting soon' : 'Occupied'}
      </div>
    </article>
  )
}

function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = async (currentSession: Session | null) => {
    setSession(currentSession)
    if (!currentSession) {
      setProfile(null)
      setLoading(false)
      return
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, role, avatar_url, email, student_id, department, semester')
      .eq('id', currentSession.user.id)
      .maybeSingle()
    if (error) {
      console.error('Unable to load account profile', error)
      setProfile(null)
    } else {
      const metadata = currentSession.user.user_metadata
      const metadataName = [metadata.full_name, metadata.name].find((value) => typeof value === 'string' && value.trim()) as string | undefined
      const metadataAvatar = [metadata.avatar_url, metadata.picture].find((value) => typeof value === 'string' && value.trim()) as string | undefined
      const profileNameIsMissing = !data?.full_name?.trim() || data.full_name === 'GapSpace Student'
      const updatedProfile = data ? {
        ...data,
        full_name: profileNameIsMissing ? metadataName || data.full_name : data.full_name,
        avatar_url: data.avatar_url || metadataAvatar || null,
      } : null
      if (data && (
        (profileNameIsMissing && metadataName) ||
        (!data.avatar_url && metadataAvatar)
      )) {
        const { error: updateError } = await supabase.from('profiles').update({
          ...(profileNameIsMissing && metadataName ? { full_name: metadataName } : {}),
          ...(!data.avatar_url && metadataAvatar ? { avatar_url: metadataAvatar } : {}),
        }).eq('id', currentSession.user.id)
        if (updateError) console.error('Unable to sync Google profile details', updateError)
      }
      setProfile(updatedProfile as Profile | null)
    }
    setLoading(false)
  }

  useEffect(() => {
    let active = true
    const initialize = async () => {
      const { data, error } = await supabase.auth.getSession()
      if (error) toast.error('Unable to restore your session')
      if (active) await loadProfile(data.session)
    }
    void initialize()
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) window.setTimeout(() => { if (active) void loadProfile(nextSession) }, 0)
    })
    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const refreshProfile = async () => {
    const { data } = await supabase.auth.getSession()
    await loadProfile(data.session)
  }

  return <AuthContext.Provider value={{ session, profile, loading, refreshProfile }}>{children}</AuthContext.Provider>
}

function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}

function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { refreshProfile } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [studentId, setStudentId] = useState('')
  const [department, setDepartment] = useState('Computer Science')
  const [semester, setSemester] = useState('1')
  const [selectedRole, setSelectedRole] = useState<Role>('student')
  const [remember, setRemember] = useState(() => localStorage.getItem('gapspace_remember') !== 'false')
  const [submitting, setSubmitting] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const navigate = useNavigate()

  const authenticateProfile = async (userId: string) => {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('full_name, role, student_id')
      .eq('id', userId)
      .maybeSingle()
    if (error) throw error
    if (!profile) {
      if (selectedRole === 'admin') {
        await supabase.auth.signOut()
        toast.error('Access denied. This account does not have administrator permissions.')
        return
      }
      navigate('/onboarding')
      return
    }
    if (selectedRole === 'admin' && profile.role !== 'admin') {
      await supabase.auth.signOut()
      toast.error('Access denied. This account does not have administrator permissions.')
      return
    }
    if (profile.role === 'student' && !profile.student_id) {
      navigate('/onboarding')
      return
    }
    await refreshProfile()
    toast.success('Signed in successfully')
    navigate(profile.role === 'admin' ? '/admin/dashboard' : '/student/dashboard')
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    try {
      if (mode === 'register') {
        if (password.length < 8) throw new Error('Use a password with at least 8 characters.')
        if (password !== confirmPassword) throw new Error('Your passwords do not match.')
        setRememberSession(remember)
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName, student_id: studentId, department, semester: Number(semester) },
          },
        })
        if (error) throw error
        toast.success('Account created. Check your email if confirmation is required.')
        navigate('/login')
        return
      }

      setRememberSession(remember)
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (error) throw error
      await authenticateProfile(data.user.id)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to complete authentication')
    } finally {
      setSubmitting(false)
    }
  }

  const signInWithGoogle = async () => {
    setGoogleLoading(true)
    setRememberSession(remember)
    sessionStorage.setItem('gapspace_requested_role', selectedRole)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
    if (error) {
      setGoogleLoading(false)
      toast.error(error.message || 'Google sign-in could not be started')
    }
  }

  const resetPassword = async () => {
    if (!email) {
      toast.error('Enter your email address first.')
      return
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) toast.error(error.message)
    else toast.success('Password reset instructions sent to your email.')
  }

  return (
    <div className="auth-page">
      <header className="auth-topbar">
        <Brand light />
        <Link to="/">Back to Home <ArrowLeft size={15} /></Link>
      </header>
      <main className="auth-stage">
        <div className="auth-glow" />
        <section className="auth-card">
          <div className="auth-card-brand"><span className="auth-brand-icon"><DoorOpen size={19} /></span><span>GAPSPACE</span></div>
          <div className="auth-eyebrow"><i /> MAKE EVERY GAP HOUR COUNT</div>
          <div className="auth-heading">
            <h1>{mode === 'login' ? 'Welcome back' : 'Find your focus'}</h1>
            <p>{mode === 'login' ? 'Sign in to find your next study space.' : 'Create a student account to get started.'}</p>
          </div>
          {mode === 'login' && (
            <div className="auth-role-switch" role="tablist" aria-label="Account type">
              <button type="button" role="tab" aria-selected={selectedRole === 'student'} className={selectedRole === 'student' ? 'selected' : ''} onClick={() => setSelectedRole('student')}>Student Login</button>
              <button type="button" role="tab" aria-selected={selectedRole === 'admin'} className={selectedRole === 'admin' ? 'selected' : ''} onClick={() => setSelectedRole('admin')}>Admin Login</button>
            </div>
          )}
          <form onSubmit={submit} className="auth-form">
            {mode === 'register' && <>
              <label>Full name<input required value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your full name" autoComplete="name" /></label>
              <div className="form-grid">
                <label>Student ID / SRN<input required value={studentId} onChange={(event) => setStudentId(event.target.value)} placeholder="e.g. REVA001" /></label>
                <label>Semester<select value={semester} onChange={(event) => setSemester(event.target.value)}>{Array.from({ length: 8 }, (_, index) => <option key={index + 1}>{index + 1}</option>)}</select></label>
              </div>
              <label>Department<select value={department} onChange={(event) => setDepartment(event.target.value)}><option>Computer Science</option><option>Engineering</option><option>Science</option><option>Business</option><option>Other</option></select></label>
            </>}
            <label>Email address<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@college.edu" autoComplete="email" /></label>
            <label>
              <span className="label-row">Password {mode === 'login' && <button type="button" className="text-button" onClick={() => void resetPassword()}>Forgot password?</button>}</span>
              <div className="password-wrap">
                <input type={showPassword ? 'text' : 'password'} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
                <button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button>
              </div>
            </label>
            {mode === 'register' && <label>Confirm password<input type="password" required minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Re-enter password" autoComplete="new-password" /></label>}
            {mode === 'login' && <label className="remember-check"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /> Remember me</label>}
            <button className="btn btn-primary auth-submit" type="submit" disabled={submitting || googleLoading}>
              {submitting ? <><span className="auth-spinner" /> Signing in...</> : mode === 'login' ? 'Sign In' : 'Create Student Account'}
            </button>
          </form>
          <>
            <div className="auth-divider"><span>OR CONTINUE WITH</span></div>
            <button className="google-button" type="button" onClick={() => void signInWithGoogle()} disabled={submitting || googleLoading}>
              {googleLoading ? <span className="auth-spinner dark-spinner" /> : <GoogleIcon />}Continue with Google
            </button>
          </>
          <p className="auth-switch">{mode === 'login' ? "Don't have an account?" : 'Already registered?'} <Link to={mode === 'login' ? '/register' : '/login'}>{mode === 'login' ? 'Create Account' : 'Sign In'}</Link></p>
          <div className="auth-tagline">A BETTER WAY TO USE YOUR CAMPUS</div>
        </section>
        <div className="auth-stage-footer"><span>© 2026 GapSpace</span><span>Secure campus access</span></div>
      </main>
    </div>
  )
}

function GoogleIcon() {
  return <svg aria-hidden="true" viewBox="0 0 48 48" width="18" height="18"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(0 4)" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94a11.05 11.05 0 0 1-4.8 7.24l7.73 6C44.38 38.05 47 31.9 47 24.55Z" /><path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.14 1.44-4.89 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" /></svg>
}

function Protected({ role, children }: { role: Role; children: React.ReactNode }) {
  const { session, profile, loading } = useAuth()
  const location = useLocation()

  useEffect(() => {
    if (session && profile && role === 'admin' && profile.role !== 'admin') {
      toast.error('Access denied. Administrator permissions are required.')
    }
  }, [session, profile, role])

  if (loading) return <div className="auth-loading"><span className="auth-spinner dark-spinner" /> Verifying your account...</div>
  if (!session) return <Navigate to="/login" state={{ from: location }} replace />
  if (!profile) return <Navigate to="/onboarding" replace />
  if (role === 'admin' && profile.role !== 'admin') return <Navigate to="/student/dashboard" replace />
  if (role === 'student' && profile.role === 'admin') return <Navigate to="/admin/dashboard" replace />
  return <>{children}</>
}

const studentLinks = [
  ['Overview', LayoutDashboard, '/dashboard'],
  ['Find Rooms', Search, '/rooms'],
  ['My Check-In', DoorOpen, '/checkin'],
  ['Scan QR', QrCode, '/scan'],
  ['Notifications', Bell, '/notifications'],
  ['History', History, '/history'],
  ['My Profile', UserRound, '/profile'],
  ['Settings', Settings, '/settings'],
] as const

function AppLayout({ children, role = 'student' }: { children: React.ReactNode; role?: Role }) {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { session, profile } = useAuth()
  const links = role === 'admin'
    ? [
        ['Overview', LayoutDashboard, '/admin'],
        ['Room Management', Building2, '/admin/rooms'],
        ['Timetable', CalendarDays, '/admin/timetable'],
        ['Active Check-Ins', DoorOpen, '/admin/checkins'],
        ['Students', Users, '/admin/students'],
        ['QR Management', QrCode, '/admin/qr'],
        ['Notifications', Bell, '/admin/notifications'],
        ['Analytics', BarChart3, '/admin/analytics'],
        ['Settings', Settings, '/admin/settings'],
      ] as const
    : studentLinks

  const logout = () => {
    void supabase.auth.signOut()
    navigate('/login')
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-head"><Brand /><button className="icon-button sidebar-close" onClick={() => setOpen(false)}><X size={18} /></button></div>
        <nav className="sidebar-nav">
          <span className="nav-label">{role === 'admin' ? 'ADMINISTRATION' : 'WORKSPACE'}</span>
          {links.map(([label, Icon, path]) => (
            <Link className={location.pathname === path ? 'active' : ''} to={path} key={label} onClick={() => setOpen(false)}>
              <Icon size={18} /><span>{label}</span>
              {label === 'Notifications' && <b className="nav-badge">3</b>}
            </Link>
          ))}
        </nav>
        <button className="logout-button" onClick={logout}><LogOut size={18} />Logout</button>
      </aside>
      {open && <button className="sidebar-backdrop" aria-label="Close menu" onClick={() => setOpen(false)} />}
      <div className="app-content">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setOpen(true)}><Menu size={20} /></button>
          <div className="top-search"><Search size={17} /><input placeholder="Search rooms, buildings..." /></div>
          <div className="top-actions">
            <div className="date-chip"><CalendarDays size={16} /><span>{new Date().toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</span></div>
            <button className="icon-button notification-button" onClick={() => navigate(role === 'admin' ? '/admin/notifications' : '/notifications')}><Bell size={19} /><i /></button>
            <div className="profile-chip">
              {profile?.avatar_url
                ? <img className="avatar avatar-image" src={profile.avatar_url} alt="" referrerPolicy="no-referrer" />
                : <div className="avatar">{profile?.full_name?.slice(0, 2).toUpperCase() || 'GS'}</div>}
              <div><strong>{profile?.full_name || session?.user.email}</strong><span>{profile?.role || role}</span></div>
            </div>
          </div>
        </header>
        <main className="app-main">{children}</main>
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: RoomStatus }) {
  return <span className={`room-status ${status}`}><i />{status === 'free' ? 'FREE' : status === 'soon' ? 'STARTING SOON' : 'OCCUPIED'}</span>
}

function useCampusRooms() {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: ['rooms'], queryFn: listRooms })

  useEffect(() => {
    const channel = supabase
      .channel('campus-room-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['rooms'] })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'check_ins' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['rooms'] })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'timetables' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['rooms'] })
      })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [queryClient])

  return query
}

function AmenityIcons({ room }: { room: Room }) {
  return (
    <div className="amenities">
      {room.hasSockets && <span title="Power sockets"><Zap size={15} /> Sockets</span>}
      {room.hasFan && <span title="Fan"><Fan size={15} /> Fan</span>}
      {room.hasAc && <span title="Air conditioning"><Wind size={15} /> AC</span>}
      {room.hasWhiteboard && <span title="Whiteboard"><Monitor size={15} /> Board</span>}
    </div>
  )
}

function Dashboard() {
  const { session, profile } = useAuth()
  const { data: rooms = [] } = useCampusRooms()
  const active = getStoredCheckin()
  const activeRoom = active ? rooms.find((room) => room.id === active.roomId) : null
  const name = profile?.full_name || String(session?.user.user_metadata.full_name || session?.user.user_metadata.name || 'there')
  const firstName = name.trim().split(/\s+/)[0] || 'there'
  return (
    <AppLayout>
      <div className="page-heading welcome-heading">
        <div>
          <span className="page-kicker">STUDENT OVERVIEW</span>
          <h1>Good morning, {firstName}!</h1>
          <p>Find your perfect study space for your next gap hour.</p>
        </div>
        <div className="live-time"><Clock3 size={16} /><span>{formatTime(new Date())}</span></div>
      </div>

      <section className="stat-grid">
        {[
          [DoorOpen, 'Available Rooms', String(rooms.filter((room) => room.status === 'free').length), 'Live on campus', 'green'],
          [Building2, 'Occupied Rooms', String(rooms.filter((room) => room.status === 'occupied').length), 'Current schedule', 'red'],
          [Clock3, 'Starting Soon', String(rooms.filter((room) => room.status === 'soon').length), 'Within 30 minutes', 'amber'],
          [CheckCircle2, 'Active Check-In', active ? '1' : '0', active ? 'Session running' : 'No active session', 'teal'],
        ].map(([Icon, label, value, detail, tone]: any) => (
          <article className="stat-card" key={label}>
            <div className={`stat-icon ${tone}`}><Icon size={20} /></div>
            <div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>
          </article>
        ))}
      </section>

      <div className="dashboard-grid">
        <section className="panel available-panel">
          <div className="panel-heading"><div><span className="panel-kicker">NEAR YOU</span><h2>Available Rooms</h2></div><Link to="/rooms">View all <ChevronRight size={16} /></Link></div>
          <div className="room-grid">
            {rooms.filter((room) => room.status !== 'occupied').map((room) => (
              <RoomCard room={room} key={room.id} />
            ))}
          </div>
        </section>

        <section className="panel active-panel">
          <div className="panel-heading"><div><span className="panel-kicker">YOUR SESSION</span><h2>My Active Check-In</h2></div></div>
          {activeRoom && active ? (
            <div className="active-session">
              <div className="room-symbol"><DoorOpen size={22} /></div>
              <h3>Room {activeRoom.roomNumber}</h3>
              <p>{activeRoom.building}, Floor {activeRoom.floor}</p>
              <div className="session-times"><span>Checked in<strong>{formatTime(new Date(active.checkInTime))}</strong></span><span>Remaining<strong>{Math.max(1, Math.ceil((new Date(active.expectedCheckoutTime).getTime() - Date.now()) / 60000))} min</strong></span></div>
              <button className="btn btn-danger" onClick={() => checkout(active?.id)}>Check Out</button>
            </div>
          ) : (
            <div className="empty-session">
              <div className="empty-icon"><DoorOpen size={22} /></div>
              <h3>No active session</h3>
              <p>Find a room and check in when you arrive.</p>
              <Link className="btn btn-primary" to="/rooms">Find a Room</Link>
            </div>
          )}
        </section>
      </div>

      <div className="bottom-grid">
        <section className="panel">
          <div className="panel-heading"><div><span className="panel-kicker">TODAY</span><h2>Upcoming Classes</h2></div></div>
          <div className="schedule-list">
            {[
              ['Mathematics', 'Room 204', 'Dr. Rao', '11:30 AM'],
              ['Web Development', 'Lab 3B', 'Prof. Iyer', '1:15 PM'],
              ['Database Systems', 'Room 301', 'Dr. Mehta', '3:00 PM'],
            ].map(([subject, room, faculty, time]) => (
              <div className="schedule-item" key={subject}><div className="schedule-time">{time}</div><div><strong>{subject}</strong><p>{room} · {faculty}</p></div><ChevronRight size={16} /></div>
            ))}
          </div>
        </section>
        <section className="panel quick-panel">
          <div className="panel-heading"><div><span className="panel-kicker">SHORTCUTS</span><h2>Quick Actions</h2></div></div>
          <div className="quick-actions">
            <Link to="/rooms"><Search size={18} /><span>Find a Room</span></Link>
            <Link to="/scan"><QrCode size={18} /><span>Scan QR</span></Link>
            <Link to="/checkin"><DoorOpen size={18} /><span>My Check-In</span></Link>
            <Link to="/history"><History size={18} /><span>View History</span></Link>
          </div>
        </section>
      </div>
    </AppLayout>
  )
}

function RoomCard({ room }: { room: Room }) {
  return (
    <article className="room-card">
      <div className="room-card-top">
        <div className="room-icon"><Building2 size={18} /></div>
        <StatusBadge status={room.status} />
      </div>
      <h3>{room.roomNumber}</h3>
      <p className="room-location"><MapPin size={14} /> {room.building} · Floor {room.floor}</p>
      <div className="free-duration">
        <Clock3 size={16} />
        <div>{room.status === 'free' ? 'Available for' : room.status === 'soon' ? 'Usable for' : 'Next class'}<strong>{room.status === 'occupied' ? room.nextClassTime : room.freeMinutes ? `${room.freeMinutes} min` : 'Open availability'}</strong></div>
      </div>
      <AmenityIcons room={room} />
      <Link className="room-link" to={`/rooms/${room.id}`}>View details <ChevronRight size={16} /></Link>
    </article>
  )
}

function checkout(id?: string) {
  if (!id) return
  const active = getStoredCheckin()
  if (!active) return
  const completed = { ...active, status: 'completed' as const, actualCheckoutTime: new Date().toISOString() }
  const history = JSON.parse(localStorage.getItem('gapspace_history') || '[]')
  localStorage.setItem('gapspace_history', JSON.stringify([completed, ...history]))
  localStorage.removeItem('gapspace_checkin')
  toast.success('Checked out successfully')
  window.dispatchEvent(new Event('storage'))
  window.location.reload()
}

function FindRooms() {
  const [status, setStatus] = useState<'all' | RoomStatus>('all')
  const [query, setQuery] = useState('')
  const [sockets, setSockets] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const { data: allRooms = [], isLoading, isError } = useCampusRooms()
  const rooms = useMemo(() => allRooms.filter((room) =>
    (status === 'all' || room.status === status) &&
    (!query || `${room.roomNumber} ${room.building} ${room.floor}`.toLowerCase().includes(query.toLowerCase())) &&
    (!sockets || room.hasSockets)
  ), [allRooms, status, query, sockets])

  return (
    <AppLayout>
      <div className="page-heading">
        <div><span className="page-kicker">ROOM DISCOVERY</span><h1>Find Your Perfect Study Space</h1><p>Discover available classrooms and make your free time productive.</p></div>
      </div>
      <div className="discovery-toolbar">
        <div className="discovery-search"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search room, building, or floor" /></div>
        <button className="btn btn-outline filter-button" onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={17} /> Filters</button>
      </div>
      <div className="filter-bar">
        {(['all', 'free', 'soon', 'occupied'] as const).map((item) => (
          <button key={item} className={status === item ? 'active' : ''} onClick={() => setStatus(item)}>
            {item === 'all' ? 'All rooms' : item === 'free' ? 'Free' : item === 'soon' ? 'Starting soon' : 'Occupied'}
          </button>
        ))}
        <button className={sockets ? 'active amenity-filter' : 'amenity-filter'} onClick={() => setSockets(!sockets)}><Zap size={14} /> Power sockets</button>
      </div>
      {filtersOpen && (
        <div className="mobile-filter-drawer">
          <label>Building<select><option>All buildings</option><option>A Block</option><option>Science Block</option><option>Technology Block</option></select></label>
          <label>Capacity<select><option>Any capacity</option><option>20+ students</option><option>30+ students</option></select></label>
        </div>
      )}
      {isLoading ? <div className="empty-state">Loading rooms...</div> : isError ? <div className="empty-state"><h2>Unable to load rooms</h2><p>Please try again shortly.</p><button className="btn btn-outline" onClick={() => window.location.reload()}>Retry</button></div> : rooms.length ? (
        <div className="room-grid discovery-grid">{rooms.map((room) => <RoomCard room={room} key={room.id} />)}</div>
      ) : (
        <div className="empty-state"><div className="empty-icon"><Search size={24} /></div><h2>No free rooms at the moment</h2><p>Try adjusting your filters or check again shortly.</p><button className="btn btn-primary" onClick={() => { setStatus('all'); setQuery(''); setSockets(false) }}>Clear filters</button></div>
      )}
    </AppLayout>
  )
}

function RoomDetails() {
  const { id } = useParams()
  const { data: rooms = [], isLoading, isError } = useCampusRooms()
  const room = rooms.find((item) => item.id === id)
  const active = getStoredCheckin()
  if (isLoading) return <AppLayout><div className="empty-state">Loading room details...</div></AppLayout>
  if (isError || !room) return <AppLayout><div className="empty-state"><h2>Room not found</h2><p>This room is no longer available.</p><Link className="btn btn-outline" to="/rooms">Back to rooms</Link></div></AppLayout>
  const checkIn = () => {
    if (room.status === 'occupied' || room.isBlocked) {
      toast.error('This room is no longer available. Please select another room.')
      return
    }
    if (active) {
      toast.error('You already have an active room session.')
      return
    }
    const now = new Date()
    const session: Checkin = {
      id: crypto.randomUUID(),
      roomId: room.id,
      checkInTime: now.toISOString(),
      expectedCheckoutTime: new Date(now.getTime() + room.freeMinutes * 60000).toISOString(),
      status: 'active',
    }
    localStorage.setItem('gapspace_checkin', JSON.stringify(session))
    toast.success("You're checked in! Enjoy your study session.")
  }

  return (
    <AppLayout>
      <Link className="back-link app-back" to="/rooms"><ArrowLeft size={16} /> Back to rooms</Link>
      <div className="room-detail-layout">
        <section className="panel room-detail-main">
          <div className="room-detail-hero">
            <div className="detail-room-icon"><Building2 size={28} /></div>
            <div><span>CLASSROOM</span><h1>Room {room.roomNumber}</h1><p><MapPin size={15} /> {room.building} · Floor {room.floor}</p></div>
            <StatusBadge status={room.status} />
          </div>
          <div className="detail-info-grid">
            <div><span>Capacity</span><strong>{room.capacity} students</strong></div>
            <div><span>Available for</span><strong>{room.status === 'occupied' ? 'Unavailable' : room.freeMinutes ? `${room.freeMinutes} minutes` : 'Open availability'}</strong></div>
            <div><span>Free until</span><strong>{room.freeUntil || 'No upcoming class'}</strong></div>
            <div><span>Next class</span><strong>{room.nextClass || 'Open schedule'} · {room.nextClassTime || 'Not scheduled'}</strong></div>
          </div>
          <div className="detail-description"><h2>About this room</h2><p>{room.description}</p></div>
          <div className="detail-amenities"><h2>Amenities</h2><AmenityIcons room={room} /></div>
        </section>
        <aside className="panel checkin-panel">
          <span className="panel-kicker">CHECK-IN</span>
          <h2>{room.status === 'occupied' ? 'Room unavailable' : 'Ready to study?'}</h2>
          {room.status === 'occupied' ? (
            <><p>This room is occupied or has a scheduled class. Please choose another available room.</p><Link className="btn btn-outline" to="/rooms">Find another room</Link></>
          ) : active ? (
            <><p>You already have an active session. Check out before starting a new one.</p><Link className="btn btn-primary" to="/checkin">View my session</Link></>
          ) : (
            <><p>By checking in, you confirm that you are using this room for study.</p><div className="checkin-confirm"><CheckCircle2 size={18} /><span>Room is currently eligible for check-in</span></div><button className="btn btn-primary checkin-button" onClick={checkIn}>I'm Using This Room</button></>
          )}
        </aside>
      </div>
    </AppLayout>
  )
}

function ScanQR() {
  const { data: rooms = [] } = useCampusRooms()
  const [scanned, setScanned] = useState<Room | null>(null)
  const [manual, setManual] = useState('')
  const scan = () => {
    const room = rooms.find((item) => item.qrToken.toLowerCase() === manual.trim().toLowerCase())
    if (!room) {
      toast.error('Invalid QR code')
      return
    }
    setScanned(room)
  }
  const confirm = () => {
    if (!scanned) return
    if (scanned.status === 'occupied') toast.error('This room is currently unavailable.')
    else {
      const now = new Date()
      localStorage.setItem('gapspace_checkin', JSON.stringify({ id: crypto.randomUUID(), roomId: scanned.id, checkInTime: now.toISOString(), expectedCheckoutTime: new Date(now.getTime() + scanned.freeMinutes * 60000).toISOString(), status: 'active' }))
      toast.success('QR verified and room check-in completed')
      setScanned(null)
    }
  }

  return (
    <AppLayout>
      <div className="page-heading"><div><span className="page-kicker">SECURE CHECK-IN</span><h1>Scan Room QR</h1><p>Verify the classroom before starting your session.</p></div></div>
      <div className="scan-layout">
        <section className="scan-camera">
          <div className="camera-frame"><div className="camera-corner tl" /><div className="camera-corner tr" /><div className="camera-corner bl" /><div className="camera-corner br" /><QrCode size={68} /><p>Camera preview ready</p></div>
          <p className="camera-help">Position the GapSpace QR code inside the frame.</p>
        </section>
        <section className="panel scan-result">
          <span className="panel-kicker">ROOM IDENTIFICATION</span>
          {scanned ? (
            <><div className="scan-room"><div className="room-icon"><Building2 size={20} /></div><div><h2>Room {scanned.roomNumber}</h2><p>{scanned.building} · Floor {scanned.floor}</p></div></div><StatusBadge status={scanned.status} /><AmenityIcons room={scanned} /><button className="btn btn-primary checkin-button" onClick={confirm} disabled={scanned.status === 'occupied'}>Confirm Check-In</button></>
          ) : (
            <><div className="scan-placeholder"><QrCode size={28} /><p>No room scanned yet</p></div><label>Room QR token<input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Enter scanned room token" /></label><button className="btn btn-primary" onClick={scan}>Validate QR Code</button></>
          )}
        </section>
      </div>
    </AppLayout>
  )
}

function MyCheckin() {
  const { data: rooms = [] } = useCampusRooms()
  const active = getStoredCheckin()
  const room = active ? rooms.find((item) => item.id === active.roomId) : null
  return (
    <AppLayout>
      <div className="page-heading"><div><span className="page-kicker">CURRENT SESSION</span><h1>My Check-In</h1><p>Manage your active study session.</p></div></div>
      {room && active ? (
        <section className="panel session-page">
          <div className="session-room"><div className="detail-room-icon"><Building2 size={26} /></div><div><StatusBadge status="occupied" /><h2>Room {room.roomNumber}</h2><p>{room.building} · Floor {room.floor}</p></div></div>
          <div className="session-stats"><div><span>Check-in time</span><strong>{formatTime(new Date(active.checkInTime))}</strong></div><div><span>Expected checkout</span><strong>{formatTime(new Date(active.expectedCheckoutTime))}</strong></div><div><span>Next class</span><strong>{room.nextClass || 'Open schedule'} · {room.nextClassTime || 'TBD'}</strong></div></div>
          <button className="btn btn-danger checkin-button" onClick={() => checkout(active.id)}>I'm Done – Check Out</button>
        </section>
      ) : (
        <div className="empty-state"><div className="empty-icon"><DoorOpen size={24} /></div><h2>No active room session</h2><p>Check in to a room to start a study session.</p><Link className="btn btn-primary" to="/rooms">Find a Room</Link></div>
      )}
    </AppLayout>
  )
}

function SimplePage({ title, kicker, children }: { title: string; kicker: string; children: React.ReactNode }) {
  return <AppLayout><div className="page-heading"><div><span className="page-kicker">{kicker}</span><h1>{title}</h1></div></div>{children}</AppLayout>
}

function NotificationPage() {
  const notifications = [
    ['Check-in successful', 'You are now checked in to Room 204.', '2 min ago'],
    ['Class starting soon', 'A class begins in Lab 3B in 18 minutes.', '12 min ago'],
    ['Room schedule changed', 'Room 301 is available until 1:00 PM.', '1 hour ago'],
  ]
  return <SimplePage title="Notifications" kicker="ACTIVITY"><section className="panel notification-list">{notifications.map(([title, message, time]) => <article key={title}><div className="notification-icon"><Bell size={18} /></div><div><h3>{title}</h3><p>{message}</p><span>{time}</span></div><i /></article>)}</section></SimplePage>
}

function HistoryPage() {
  let history: any[] = []
  try { history = JSON.parse(localStorage.getItem('gapspace_history') || '[]') } catch {}
  return <SimplePage title="Session History" kicker="YOUR ACTIVITY"><section className="panel table-panel"><table><thead><tr><th>Room</th><th>Date</th><th>Check-in</th><th>Status</th></tr></thead><tbody>{history.length ? history.map((item) => <tr key={item.id}><td>Room {demoRooms.find((room) => room.id === item.roomId)?.roomNumber}</td><td>{new Date(item.checkInTime).toLocaleDateString()}</td><td>{formatTime(new Date(item.checkInTime))}</td><td><span className="table-status">Completed</span></td></tr>) : <tr><td colSpan={4}><div className="table-empty">No completed sessions yet</div></td></tr>}</tbody></table></section></SimplePage>
}

function ProfilePage() {
  const { session, profile } = useAuth()
  const name = profile?.full_name || String(session?.user.user_metadata.full_name || session?.user.user_metadata.name || '')
  const email = profile?.email || session?.user.email || ''
  return (
    <SimplePage title="My Profile" kicker="ACCOUNT">
      <section className="panel profile-panel">
        <div className="profile-header">
          {profile?.avatar_url
            ? <img className="profile-avatar avatar-image" src={profile.avatar_url} alt={`${name || 'Student'} profile`} referrerPolicy="no-referrer" />
            : <div className="profile-avatar">{name.slice(0, 2).toUpperCase() || 'GS'}</div>}
          <div><h2>{name || 'Student profile'}</h2><p>{profile?.department || 'Department not set'}{profile?.semester ? ` · Semester ${profile.semester}` : ''}</p></div>
        </div>
        <div className="profile-fields"><label>Full name<input defaultValue={name} /></label><label>College email<input defaultValue={email} readOnly /></label><label>Student ID / SRN<input defaultValue={profile?.student_id || ''} /></label><label>Department<select defaultValue={profile?.department || 'Computer Science'}><option>Computer Science</option><option>Engineering</option><option>Science</option><option>Business</option><option>Other</option></select></label></div>
        <button className="btn btn-primary" onClick={() => toast.success('Profile changes saved')}>Save changes</button>
      </section>
    </SimplePage>
  )
}

function SettingsPage() {
  return <SimplePage title="Settings" kicker="PREFERENCES"><section className="panel settings-panel"><div><h3>Notifications</h3><p>Receive class and session reminders.</p></div><label className="toggle"><input type="checkbox" defaultChecked /><span /></label><div><h3>Browser notifications</h3><p>Use alerts only when permission is granted.</p></div><button className="btn btn-outline" onClick={() => toast.success('Browser notifications are managed in site settings')}>Manage permissions</button></section></SimplePage>
}

function AdminDashboard() {
  const navigate = useNavigate()
  const { data: rooms = [] } = useCampusRooms()
  return (
    <AppLayout role="admin">
      <div className="page-heading welcome-heading"><div><span className="page-kicker">ADMIN OVERVIEW</span><h1>Campus Operations</h1><p>Monitor room utilization and student activity.</p></div><button className="btn btn-primary" onClick={() => navigate('/admin/rooms')}><Plus size={16} /> Add room</button></div>
      <section className="stat-grid admin-stat-grid">
        {[
          [Building2, 'Total Rooms', String(rooms.length), 'Across campus'],
          [DoorOpen, 'Free Rooms', String(rooms.filter((room) => room.status === 'free').length), 'Available now'],
          [Clock3, 'Starting Soon', String(rooms.filter((room) => room.status === 'soon').length), 'Within 30 minutes'],
          [Users, 'Occupied Rooms', String(rooms.filter((room) => room.status === 'occupied').length), 'Class, check-in, or block'],
        ].map(([Icon, label, value, detail]: any) => <article className="stat-card" key={label}><div className="stat-icon teal"><Icon size={20} /></div><div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div></article>)}
      </section>
      <div className="dashboard-grid">
        <section className="panel"><div className="panel-heading"><div><span className="panel-kicker">UTILIZATION</span><h2>Room Usage Today</h2></div></div><div className="chart-bars">{[42,68,54,82,72,48,76].map((height, i) => <div key={i}><span style={{ height: `${height}%` }} /><small>{['8 AM','10 AM','12 PM','2 PM','4 PM','6 PM','Now'][i]}</small></div>)}</div></section>
        <section className="panel"><div className="panel-heading"><div><span className="panel-kicker">LIVE ACTIVITY</span><h2>Active Check-Ins</h2></div></div><div className="admin-checkins"><div><strong>Room 204</strong><span>Aarav Sharma</span><b>42 min left</b></div><div><strong>Room 301</strong><span>Neha Patel</span><b>68 min left</b></div></div></section>
      </div>
    </AppLayout>
  )
}

function AuthCallback() {
  const { session, profile, loading } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (loading) return
    if (!session) {
      toast.error('Google sign-in was cancelled or could not be completed.')
      navigate('/login', { replace: true })
      return
    }
    if (!profile) {
      if (sessionStorage.getItem('gapspace_requested_role') === 'admin') {
        sessionStorage.removeItem('gapspace_requested_role')
        void supabase.auth.signOut()
        toast.error('Access denied. This account does not have administrator permissions.')
        navigate('/login', { replace: true })
        return
      }
      navigate('/onboarding', { replace: true })
      return
    }
    const requestedRole = sessionStorage.getItem('gapspace_requested_role')
    sessionStorage.removeItem('gapspace_requested_role')
    if (requestedRole === 'admin' && profile.role !== 'admin') {
      void supabase.auth.signOut()
      toast.error('Access denied. This account does not have administrator permissions.')
      navigate('/login', { replace: true })
      return
    }
    if (profile.role === 'student' && !profile.student_id) {
      navigate('/onboarding', { replace: true })
      return
    }
    navigate(profile.role === 'admin' ? '/admin/dashboard' : '/student/dashboard', { replace: true })
  }, [loading, session, profile, navigate])

  return <div className="auth-loading"><span className="auth-spinner dark-spinner" /> Completing secure sign-in...</div>
}

function Onboarding() {
  const { session, profile, refreshProfile } = useAuth()
  const [fullName, setFullName] = useState(profile?.full_name || String(session?.user.user_metadata.full_name || session?.user.user_metadata.name || ''))
  const [studentId, setStudentId] = useState(profile?.student_id || '')
  const [department, setDepartment] = useState(profile?.department || 'Computer Science')
  const [semester, setSemester] = useState(String(profile?.semester || 1))
  const [saving, setSaving] = useState(false)
  const navigate = useNavigate()

  if (!session) return <Navigate to="/login" replace />

  const finish = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!session) return
    setSaving(true)
    const { error } = await supabase.from('profiles').upsert({
      id: session.user.id,
      full_name: fullName,
      email: session.user.email,
      student_id: studentId,
      department,
      semester: Number(semester),
      role: 'student',
    }, { onConflict: 'id' })
    if (error) {
      console.error('Unable to save student profile', error)
      if (error.code === '23505') {
        toast.error('This student ID is already registered. Check it or contact your administrator.')
      } else if (error.code === '42501') {
        toast.error('Supabase denied profile access. Run migration 0002_api_grants.sql, then try again.')
      } else if (error.code === '42P01' || error.code === 'PGRST205') {
        toast.error('GapSpace database tables are not set up yet. Run migrations 0001 and 0002 in Supabase.')
      } else {
        toast.error('Unable to save your profile. Check the Supabase setup and try again.')
      }
      setSaving(false)
      return
    }
    await refreshProfile()
    toast.success('Student profile completed')
    navigate('/student/dashboard', { replace: true })
  }

  return (
    <div className="auth-page">
      <header className="auth-topbar"><Brand light /><Link to="/">Back to Home <ArrowLeft size={15} /></Link></header>
      <main className="auth-stage"><div className="auth-glow" /><section className="auth-card">
        <div className="auth-card-brand"><span className="auth-brand-icon"><DoorOpen size={19} /></span><span>STUDENT ONBOARDING</span></div>
        <div className="auth-heading"><h1>Complete your profile</h1><p>We need a few details before you can use GapSpace.</p></div>
        <form className="auth-form" onSubmit={finish}>
          <label>Full name<input required value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" /></label>
          <label>Student ID / SRN<input required value={studentId} onChange={(event) => setStudentId(event.target.value)} /></label>
          <label>Department<select value={department} onChange={(event) => setDepartment(event.target.value)}><option>Computer Science</option><option>Engineering</option><option>Science</option><option>Business</option><option>Other</option></select></label>
          <label>Semester<select value={semester} onChange={(event) => setSemester(event.target.value)}>{Array.from({ length: 8 }, (_, index) => <option key={index + 1}>{index + 1}</option>)}</select></label>
          <button className="btn btn-primary auth-submit" disabled={saving}>{saving ? 'Saving profile...' : 'Continue to GapSpace'}</button>
        </form>
      </section></main>
    </div>
  )
}

function ResetPassword() {
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const navigate = useNavigate()
  const updatePassword = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    const { error } = await supabase.auth.updateUser({ password })
    if (error) toast.error(error.message)
    else {
      toast.success('Password updated. Please sign in.')
      await supabase.auth.signOut()
      navigate('/login', { replace: true })
    }
    setSaving(false)
  }
  return <div className="auth-page"><header className="auth-topbar"><Brand light /><Link to="/">Back to Home <ArrowLeft size={15} /></Link></header><main className="auth-stage"><div className="auth-glow" /><section className="auth-card"><div className="auth-heading"><h1>Reset password</h1><p>Choose a new password for your account.</p></div><form className="auth-form" onSubmit={updatePassword}><label>New password<input type="password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" /></label><button className="btn btn-primary auth-submit" disabled={saving}>{saving ? 'Updating...' : 'Update password'}</button></form></section></main></div>
}

const blankRoomInput: RoomInput = {
  roomNumber: '',
  building: '',
  floor: 0,
  capacity: 1,
  description: '',
  hasSockets: false,
  hasFan: false,
  hasAc: false,
  hasWhiteboard: false,
}

function notifyRoomError(error: unknown, fallbackMessage = 'Unable to add room. Please try again.') {
  console.error('Room management request failed', error)
  const code = error instanceof RoomServiceError
    ? error.code
    : error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
      ? error.code
      : ''
  if (code === 'duplicate' || code === '23505') {
    toast.error('A room with this number already exists in this building.')
  } else if (code === 'not_admin' || code === '42501') {
    toast.error('You do not have administrator permissions.')
  } else {
    toast.error(fallbackMessage)
  }
}

function RoomFormModal({ initial, saving, onCancel, onSave }: {
  initial?: Room
  saving: boolean
  onCancel: () => void
  onSave: (input: RoomInput) => void
}) {
  const [values, setValues] = useState<RoomInput>(initial ? {
    roomNumber: initial.roomNumber,
    building: initial.building,
    floor: initial.floor,
    capacity: initial.capacity,
    description: initial.description,
    hasSockets: initial.hasSockets,
    hasFan: initial.hasFan,
    hasAc: initial.hasAc,
    hasWhiteboard: initial.hasWhiteboard,
  } : blankRoomInput)

  const change = <K extends keyof RoomInput>(key: K, value: RoomInput[K]) => {
    setValues((current) => ({ ...current, [key]: value }))
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!values.roomNumber.trim() || !values.building.trim() || !Number.isInteger(values.floor) || !Number.isInteger(values.capacity) || values.capacity < 1) {
      toast.error('Please complete all required fields.')
      return
    }
    onSave({ ...values, roomNumber: values.roomNumber.trim(), building: values.building.trim() })
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onCancel() }}>
      <section className="room-modal" role="dialog" aria-modal="true" aria-labelledby="room-modal-title">
        <div className="room-modal-heading">
          <div><span className="panel-kicker">ROOM MANAGEMENT</span><h2 id="room-modal-title">{initial ? 'Edit room' : 'Add a classroom'}</h2><p>Enter the room details and amenities.</p></div>
          <button type="button" className="icon-button" aria-label="Close dialog" disabled={saving} onClick={onCancel}><X size={18} /></button>
        </div>
        <form className="room-form" onSubmit={submit}>
          <div className="room-form-grid">
            <label>Room number<input autoFocus required value={values.roomNumber} onChange={(event) => change('roomNumber', event.target.value)} placeholder="e.g. 204" /></label>
            <label>Building<input required value={values.building} onChange={(event) => change('building', event.target.value)} placeholder="e.g. A Block" /></label>
            <label>Floor<input type="number" step="1" required value={Number.isNaN(values.floor) ? '' : values.floor} onChange={(event) => change('floor', event.target.valueAsNumber)} /></label>
            <label>Capacity<input type="number" min="1" step="1" required value={values.capacity} onChange={(event) => change('capacity', event.target.valueAsNumber)} /></label>
          </div>
          <fieldset className="room-amenities-fieldset">
            <legend>Amenities</legend>
            <label><input type="checkbox" checked={values.hasSockets} onChange={(event) => change('hasSockets', event.target.checked)} /> Power sockets</label>
            <label><input type="checkbox" checked={values.hasFan} onChange={(event) => change('hasFan', event.target.checked)} /> Fan</label>
            <label><input type="checkbox" checked={values.hasAc} onChange={(event) => change('hasAc', event.target.checked)} /> Air conditioning</label>
            <label><input type="checkbox" checked={values.hasWhiteboard} onChange={(event) => change('hasWhiteboard', event.target.checked)} /> Whiteboard</label>
          </fieldset>
          <label className="room-description-label">Room description <span>Optional</span><textarea rows={3} value={values.description} onChange={(event) => change('description', event.target.value)} placeholder="Describe this study space" /></label>
          <div className="room-modal-actions">
            <button type="button" className="btn btn-outline" disabled={saving} onClick={onCancel}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : initial ? 'Save changes' : 'Add Room'}</button>
          </div>
        </form>
      </section>
    </div>
  )
}

function RoomQrDialog({ room, onClose }: { room: Room; onClose: () => void }) {
  const [image, setImage] = useState('')
  useEffect(() => {
    let active = true
    void QRCode.toDataURL(room.qrToken, { width: 280, margin: 2, color: { dark: '#071226', light: '#ffffff' } })
      .then((url) => { if (active) setImage(url) })
      .catch((error: unknown) => {
        console.error('Unable to generate room QR code', error)
        toast.error('Unable to generate QR code.')
      })
    return () => { active = false }
  }, [room.qrToken])

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="room-modal qr-modal" role="dialog" aria-modal="true" aria-labelledby="qr-modal-title">
        <div className="room-modal-heading"><div><span className="panel-kicker">ROOM QR CODE</span><h2 id="qr-modal-title">{room.roomNumber} · {room.building}</h2><p>Scan to identify this room in GapSpace.</p></div><button className="icon-button" aria-label="Close QR code" onClick={onClose}><X size={18} /></button></div>
        {image ? <img className="generated-qr" src={image} alt={`QR code for ${room.roomNumber}`} /> : <div className="qr-loading">Generating secure QR code...</div>}
        <code className="qr-token">{room.qrToken}</code>
        <div className="room-modal-actions"><button className="btn btn-outline" onClick={onClose}>Close</button><a className={`btn btn-primary ${image ? '' : 'disabled'}`} href={image || undefined} download={`gapspace-${room.roomNumber}-qr.png`}>Download QR</a></div>
      </section>
    </div>
  )
}

function RoomManagement() {
  const queryClient = useQueryClient()
  const { data: rooms = [], isLoading, isError, refetch } = useCampusRooms()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Room | null>(null)
  const [qrRoom, setQrRoom] = useState<Room | null>(null)
  const saveMutation = useMutation({
    mutationFn: (input: RoomInput) => editing ? updateRoom(editing.id, input) : createRoom(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['rooms'] })
      toast.success(editing ? 'Room updated successfully!' : 'Room added successfully!')
      setModalOpen(false)
      setEditing(null)
    },
    onError: (error) => notifyRoomError(error, editing ? 'Unable to update room. Please try again.' : 'Unable to add room. Please try again.'),
  })
  const removeMutation = useMutation({
    mutationFn: deleteRoom,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['rooms'] })
      toast.success('Room deleted successfully.')
    },
    onError: (error) => notifyRoomError(error, 'Unable to delete room. Please try again.'),
  })

  const openNewRoom = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const removeRoom = (room: Room) => {
    if (window.confirm(`Delete Room ${room.roomNumber} in ${room.building}? Related timetable entries and check-ins will also be deleted.`)) {
      removeMutation.mutate(room.id)
    }
  }

  return (
    <AppLayout role="admin">
      <div className="page-heading"><div><span className="page-kicker">ADMINISTRATION</span><h1>Room Management</h1><p>Add and maintain campus classrooms.</p></div><button className="btn btn-primary" onClick={openNewRoom}><Plus size={16} /> Add room</button></div>
      <section className="panel table-panel">
        {isLoading ? <div className="room-table-state">Loading rooms...</div> : isError ? <div className="room-table-state"><p>Unable to load rooms from Supabase.</p><button className="btn btn-outline" onClick={() => void refetch()}>Retry</button></div> : rooms.length === 0 ? <div className="room-table-state"><h2>No rooms yet</h2><p>Add the first room to make it available in room discovery.</p><button className="btn btn-primary" onClick={openNewRoom}><Plus size={16} /> Add room</button></div> : (
          <table><thead><tr><th>Room</th><th>Building</th><th>Floor</th><th>Capacity</th><th>Amenities</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{rooms.map((room) => <tr key={room.id}>
              <td><strong>{room.roomNumber}</strong></td><td>{room.building}</td><td>{room.floor}</td><td>{room.capacity}</td>
              <td><AmenityIcons room={room} /></td><td><StatusBadge status={room.status} /></td>
              <td><div className="room-row-actions">
                <button className="btn btn-outline" onClick={() => { setEditing(room); setModalOpen(true) }}>Edit</button>
                <button className="btn btn-outline" onClick={() => setQrRoom(room)} aria-label={`Generate QR for ${room.roomNumber}`}><QrCode size={15} /></button>
                <button className="btn btn-outline room-delete-button" disabled={removeMutation.isPending} onClick={() => removeRoom(room)} aria-label={`Delete ${room.roomNumber}`}><X size={15} /></button>
              </div></td>
            </tr>)}</tbody>
          </table>
        )}
      </section>
      {modalOpen && <RoomFormModal key={editing?.id || 'new-room'} initial={editing || undefined} saving={saveMutation.isPending} onCancel={() => { setModalOpen(false); setEditing(null) }} onSave={(input) => saveMutation.mutate(input)} />}
      {qrRoom && <RoomQrDialog room={qrRoom} onClose={() => setQrRoom(null)} />}
    </AppLayout>
  )
}

function QrManagementPage() {
  const { data: rooms = [], isLoading, isError } = useCampusRooms()
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null)
  return (
    <AppLayout role="admin">
      <div className="page-heading"><div><span className="page-kicker">ADMINISTRATION</span><h1>QR Management</h1><p>Generate and download room door codes.</p></div><Link className="btn btn-primary" to="/admin/rooms"><Building2 size={16} /> Room Management</Link></div>
      <section className="panel table-panel">
        {isLoading ? <div className="room-table-state">Loading rooms...</div> : isError ? <div className="room-table-state"><h2>Unable to load room QR codes</h2><p>Check your Supabase connection and try again.</p></div> : rooms.length === 0 ? <div className="room-table-state"><h2>No rooms available</h2><p>Add a room before generating its QR code.</p><Link className="btn btn-primary" to="/admin/rooms">Add a room</Link></div> : (
          <table><thead><tr><th>Room</th><th>Building</th><th>QR token</th><th>Action</th></tr></thead><tbody>
            {rooms.map((room) => <tr key={room.id}><td><strong>{room.roomNumber}</strong></td><td>{room.building}</td><td><code>{room.qrToken}</code></td><td><button className="btn btn-outline" onClick={() => setSelectedRoom(room)}><QrCode size={15} /> Preview / Download</button></td></tr>)}
          </tbody></table>
        )}
      </section>
      {selectedRoom && <RoomQrDialog room={selectedRoom} onClose={() => setSelectedRoom(null)} />}
    </AppLayout>
  )
}

function AdminTablePage({ title, type }: { title: string; type: 'rooms' | 'timetable' | 'checkins' | 'students' | 'qr' | 'analytics' | 'settings' | 'notifications' }) {
  if (type === 'rooms') return <RoomManagement />
  if (type === 'qr') return <QrManagementPage />
  const content = type === 'timetable'
    ? { headers: ['Subject', 'Room', 'Faculty', 'Time'], rows: [['Mathematics','204','Dr. Rao','11:30 AM'],['Web Development','Lab 3B','Prof. Iyer','1:15 PM'],['Database Systems','301','Dr. Mehta','3:00 PM']] }
    : type === 'students'
      ? { headers: ['Student', 'Student ID', 'Department', 'Status'], rows: [['Aarav Sharma','REVA001','Computer Science','Active'],['Neha Patel','REVA014','Engineering','Active']] }
      : type === 'checkins'
          ? { headers: ['Student', 'Room', 'Check-in', 'Expected out'], rows: [['Aarav Sharma','204','9:10 AM','10:30 AM'],['Neha Patel','301','9:25 AM','11:00 AM']] }
          : type === 'notifications'
            ? { headers: ['Recipient', 'Type', 'Status'], rows: [['Aarav Sharma','Check-in','Read'],['Neha Patel','Class warning','Unread']] }
            : { headers: ['Metric', 'Value'], rows: [['Total check-ins','38'],['Room utilization','64%'],['Peak period','10 AM - 12 PM']] }
  return (
    <AppLayout role="admin">
      <div className="page-heading"><div><span className="page-kicker">ADMINISTRATION</span><h1>{title}</h1></div>{type === 'timetable' ? <button className="btn btn-primary"><Plus size={16} /> Add schedule</button> : type === 'analytics' ? <button className="btn btn-outline"><Download size={16} /> Export</button> : null}</div>
      <section className="panel table-panel"><table><thead><tr>{content.headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{content.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{j === 0 ? <strong>{cell}</strong> : cell}</td>)}</tr>)}</tbody></table></section>
    </AppLayout>
  )
}

function NotFound() {
  return <div className="not-found"><Brand /><h1>Page not found</h1><Link className="btn btn-primary" to="/">Go home</Link></div>
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/dashboard" element={<Protected role="student"><Dashboard /></Protected>} />
        <Route path="/student/dashboard" element={<Protected role="student"><Dashboard /></Protected>} />
        <Route path="/rooms" element={<Protected role="student"><FindRooms /></Protected>} />
        <Route path="/rooms/:id" element={<Protected role="student"><RoomDetails /></Protected>} />
        <Route path="/checkin" element={<Protected role="student"><MyCheckin /></Protected>} />
        <Route path="/scan" element={<Protected role="student"><ScanQR /></Protected>} />
        <Route path="/notifications" element={<Protected role="student"><NotificationPage /></Protected>} />
        <Route path="/history" element={<Protected role="student"><HistoryPage /></Protected>} />
        <Route path="/profile" element={<Protected role="student"><ProfilePage /></Protected>} />
        <Route path="/settings" element={<Protected role="student"><SettingsPage /></Protected>} />
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/admin/dashboard" element={<Protected role="admin"><AdminDashboard /></Protected>} />
        <Route path="/admin/rooms" element={<Protected role="admin"><AdminTablePage title="Room Management" type="rooms" /></Protected>} />
        <Route path="/admin/timetable" element={<Protected role="admin"><AdminTablePage title="Timetable Management" type="timetable" /></Protected>} />
        <Route path="/admin/checkins" element={<Protected role="admin"><AdminTablePage title="Active Check-Ins" type="checkins" /></Protected>} />
        <Route path="/admin/students" element={<Protected role="admin"><AdminTablePage title="Student Management" type="students" /></Protected>} />
        <Route path="/admin/qr" element={<Protected role="admin"><AdminTablePage title="QR Management" type="qr" /></Protected>} />
        <Route path="/admin/notifications" element={<Protected role="admin"><AdminTablePage title="Notifications" type="notifications" /></Protected>} />
        <Route path="/admin/analytics" element={<Protected role="admin"><AdminTablePage title="Analytics" type="analytics" /></Protected>} />
        <Route path="/admin/settings" element={<Protected role="admin"><AdminTablePage title="Admin Settings" type="settings" /></Protected>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <Toaster position="top-right" richColors />
    </AuthProvider>
  )
}
