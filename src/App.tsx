import React, { useState, useEffect, FormEvent } from 'react';
import { 
  Menu,
  X,
  LayoutDashboard, 
  Calendar, 
  Users, 
  Image as ImageIcon, 
  ChevronRight, 
  Search, 
  Bell, 
  User, 
  MoreHorizontal,
  Camera,
  Video,
  Scissors,
  Wind,
  BookOpen,
  ExternalLink,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Send,
  FolderOpen,
  UserPlus,
  Phone,
  Plus
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  signInWithEmailAndPassword, 
  onAuthStateChanged, 
  signOut,
  User as FirebaseUser,
  GoogleAuthProvider,
  signInWithPopup
} from 'firebase/auth';
import { 
  collection, 
  query, 
  onSnapshot, 
  doc, 
  setDoc, 
  addDoc, 
  updateDoc, 
  orderBy,
  Timestamp
} from 'firebase/firestore';
import { auth, db } from './firebase';

// --- Types ---
type Page = 'login' | 'dashboard' | 'events' | 'event-detail' | 'resources' | 'photo-selection' | 'profile';

interface UserProfile {
  fullName: string;
  role: string;
  email: string;
  phone: string;
  avatar: string;
}

interface Event {
  id: string;
  couple: string;
  bride: string;
  groom: string;
  date: string;
  venue: string;
  city: string;
  status: 'Upcoming' | 'In Progress' | 'Selection' | 'Editing' | 'Delivered';
  photographer: string;
  videographer: string;
  editor: string;
  drone: string;
  albumDesigner: string;
  notes: string;
  selectionStatus?: 'Pending' | 'In Progress' | 'Completed';
  editingStatus?: 'Pending' | 'In Progress' | 'Completed';
  deliveryStatus?: 'Pending' | 'In Progress' | 'Completed';
  driveLink?: string;
  selectionLink?: string;
  clientPhone?: string;
  clientEmail?: string;
}

// --- Components ---

const SidebarItem = ({ icon: Icon, label, active, onClick }: { icon: any, label: string, active: boolean, onClick: () => void }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-5 px-10 py-5 transition-all duration-300 group relative ${
      active 
        ? 'text-white bg-white/[0.08]' 
        : 'text-[#EAEAEA]/70 hover:text-white hover:bg-white/[0.04]'
    }`}
  >
    {active && (
      <motion.div 
        layoutId="activeNav"
        className="absolute left-0 top-0 bottom-0 w-1 bg-accent shadow-[0_0_15px_rgba(184,147,80,0.6)]"
      />
    )}
    <Icon size={18} className={`transition-colors duration-300 ${active ? 'text-accent' : 'text-[#EAEAEA]/60 group-hover:text-white'}`} />
    <span className={`text-[11px] uppercase tracking-[0.25em] font-semibold transition-all duration-300`}>{label}</span>
  </button>
);

const Badge = ({ status }: { status: string }) => {
  const colors: Record<string, string> = {
    'Upcoming': 'bg-blue-100/50 text-blue-800 border-blue-200',
    'In Progress': 'bg-amber-100/50 text-amber-800 border-amber-200',
    'Selection': 'bg-purple-100/50 text-purple-800 border-purple-200',
    'Editing': 'bg-indigo-100/50 text-indigo-800 border-indigo-200',
    'Delivered': 'bg-emerald-100/50 text-emerald-800 border-emerald-200',
  };
  
  return (
    <span className={`premium-badge ${colors[status] || 'bg-gray-100/50 text-gray-800 border-gray-200'}`}>
      {status}
    </span>
  );
};

export default function App() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [activePage, setActivePage] = useState<Page>('dashboard');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [resourceFilter, setResourceFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  
  const [events, setEvents] = useState<Event[]>([]);
  const [resources, setResources] = useState<any[]>([]);
  const [selections, setSelections] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<{ id: string, message: string, type: 'info' | 'success' | 'error', time: string }[]>([]);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  const addNotification = (message: string, type: 'info' | 'success' | 'error' = 'info') => {
    const id = Math.random().toString(36).substring(7);
    const newNotif = { id, message, type, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
    setNotifications(prev => [newNotif, ...prev].slice(0, 5));
    
    // Auto remove after 5 seconds
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 5000);
  };
  
  // Profile State
  const [userProfile, setUserProfile] = useState<UserProfile>({
    fullName: 'Loading...',
    role: 'Team Member',
    email: '',
    phone: '',
    avatar: 'https://i.pravatar.cc/200?u=default'
  });
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [tempProfile, setTempProfile] = useState<UserProfile>(userProfile);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setIsLoggedIn(!!user);
      setIsAuthReady(true);
      if (user) {
        // Load profile
        const userDoc = doc(db, 'users', user.uid);
        onSnapshot(userDoc, (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data() as UserProfile;
            setUserProfile(data);
            setTempProfile(data);
          } else {
            // Initialize profile if not exists
            const initialProfile = {
              fullName: user.displayName || 'New User',
              role: 'Operations Lead',
              email: user.email || '',
              phone: '',
              avatar: user.photoURL || 'https://i.pravatar.cc/200?u=' + user.uid
            };
            setDoc(userDoc, initialProfile);
          }
        });
      }
    });
    return () => unsubscribe();
  }, []);

  // Data Listeners
  useEffect(() => {
    if (!currentUser) return;

    const eventsQuery = query(collection(db, 'events'), orderBy('date', 'desc'));
    const unsubEvents = onSnapshot(eventsQuery, (snapshot) => {
      const eventsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Event));
      setEvents(eventsList);
    });

    const resourcesQuery = query(collection(db, 'resources'));
    const unsubResources = onSnapshot(resourcesQuery, (snapshot) => {
      const resourcesList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setResources(resourcesList);
    });

    const selectionsQuery = query(collection(db, 'selections'));
    const unsubSelections = onSnapshot(selectionsQuery, (snapshot) => {
      const selectionsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setSelections(selectionsList);
    });

    return () => {
      unsubEvents();
      unsubResources();
      unsubSelections();
    };
  }, [currentUser]);

  const handleProfileSave = async () => {
    if (!currentUser) return;
    try {
      await setDoc(doc(db, 'users', currentUser.uid), tempProfile);
      setUserProfile(tempProfile);
      setIsEditingProfile(false);
      addNotification("Profile updated successfully", "success");
    } catch (error) {
      console.error("Error saving profile:", error);
      addNotification("Failed to update profile", "error");
    }
  };

  const handleProfileCancel = () => {
    setTempProfile(userProfile);
    setIsEditingProfile(false);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setTempProfile({ ...tempProfile, avatar: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const [isAssigningEditor, setIsAssigningEditor] = useState(false);
  const [newEditorName, setNewEditorName] = useState('');

  const handleAssignEditor = async () => {
    if (!selectedEventId || !newEditorName) return;
    try {
      await updateDoc(doc(db, 'events', selectedEventId), {
        editor: newEditorName
      });
      setIsAssigningEditor(false);
      setNewEditorName('');
    } catch (error) {
      console.error("Error assigning editor:", error);
    }
  };

  const [isAddResourceModalOpen, setIsAddResourceModalOpen] = useState(false);
  const [newResourceForm, setNewResourceForm] = useState({
    name: '',
    role: 'Photographer',
    city: '',
    phone: '',
    availability: 'High',
    speed: 'Fast',
    notes: '',
    rating: '5.0'
  });

  const handleAddResource = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    try {
      await addDoc(collection(db, 'resources'), {
        ...newResourceForm,
        createdAt: Timestamp.now(),
        createdBy: currentUser.uid
      });
      setIsAddResourceModalOpen(false);
      setNewResourceForm({
        name: '',
        role: 'Photographer',
        city: '',
        phone: '',
        availability: 'High',
        speed: 'Fast',
        notes: '',
        rating: '5.0'
      });
    } catch (error) {
      console.error("Error adding resource:", error);
    }
  };

  const [isAddEventModalOpen, setIsAddEventModalOpen] = useState(false);
  const [newEventForm, setNewEventForm] = useState({
    couple: '',
    bride: '',
    groom: '',
    city: '',
    venue: '',
    date: '',
    status: 'Upcoming' as Event['status'],
    driveLink: '',
    selectionLink: '',
    clientPhone: '',
    clientEmail: ''
  });

  const handleAddEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    try {
      const eventData = {
        ...newEventForm,
        photographer: 'TBD',
        videographer: 'TBD',
        editor: 'TBD',
        drone: 'TBD',
        albumDesigner: 'TBD',
        notes: '',
        selectionStatus: 'Pending',
        editingStatus: 'Pending',
        deliveryStatus: 'Pending',
        createdAt: Timestamp.now(),
        createdBy: currentUser.uid
      };
      const docRef = await addDoc(collection(db, 'events'), eventData);
      setIsAddEventModalOpen(false);
      setNewEventForm({
        couple: '',
        bride: '',
        groom: '',
        city: '',
        venue: '',
        date: '',
        status: 'Upcoming',
        driveLink: '',
        selectionLink: '',
        clientPhone: '',
        clientEmail: ''
      });
      navigateToEvent(docRef.id);
    } catch (error) {
      console.error("Error adding event:", error);
    }
  };

  const [isEditingEventDetail, setIsEditingEventDetail] = useState(false);
  const [tempEventDetail, setTempEventDetail] = useState<Partial<Event>>({});

  const handleEditEventDetail = () => {
    if (!selectedEvent) return;
    setTempEventDetail({
      status: selectedEvent.status,
      couple: selectedEvent.couple,
      bride: selectedEvent.bride,
      groom: selectedEvent.groom,
      venue: selectedEvent.venue,
      city: selectedEvent.city,
      notes: selectedEvent.notes,
      photographer: selectedEvent.photographer,
      videographer: selectedEvent.videographer,
      editor: selectedEvent.editor,
      drone: selectedEvent.drone,
      albumDesigner: selectedEvent.albumDesigner,
      selectionStatus: selectedEvent.selectionStatus || 'Pending',
      editingStatus: selectedEvent.editingStatus || 'Pending',
      deliveryStatus: selectedEvent.deliveryStatus || 'Pending',
      driveLink: selectedEvent.driveLink || '',
      selectionLink: selectedEvent.selectionLink || '',
      clientPhone: selectedEvent.clientPhone || '',
      clientEmail: selectedEvent.clientEmail || '',
    });
    setIsEditingEventDetail(true);
  };

  const handleSaveEventDetail = async () => {
    if (!selectedEventId) return;
    try {
      await updateDoc(doc(db, 'events', selectedEventId), tempEventDetail);
      setIsEditingEventDetail(false);
      addNotification("Event details updated successfully", "success");
    } catch (error) {
      console.error("Error saving event detail:", error);
      addNotification("Failed to update event details", "error");
    }
  };

  const selectedEvent = events.find(e => e.id === selectedEventId) || events[0] || null;

  const filteredEvents = events.filter(event => {
    const query = searchQuery.toLowerCase();
    return (
      event.couple.toLowerCase().includes(query) ||
      event.venue.toLowerCase().includes(query) ||
      event.city.toLowerCase().includes(query)
    );
  });

  const filteredResources = resources.filter(resource => {
    const query = searchQuery.toLowerCase();
    const matchesCategory = resourceFilter === 'All' || resource.role.includes(resourceFilter);
    const matchesSearch = 
      resource.name.toLowerCase().includes(query) ||
      resource.role.toLowerCase().includes(query) ||
      resource.city.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  const navigateToEvent = (id: string) => {
    setSelectedEventId(id);
    setActivePage('event-detail');
  };

  // Dashboard Stats Calculations
  const totalWeddings = events.length;
  const selectionPending = events.filter(e => e.status === 'Selection').length;
  const editingPending = events.filter(e => e.status === 'Editing' || e.status === 'In Progress').length;
  const deliveredCount = events.filter(e => e.status === 'Delivered').length;

  const selectionCompletion = events.length > 0 
    ? Math.round((events.filter(e => e.selectionStatus === 'Completed').length / events.length) * 100) 
    : 0;
  const editingCompletion = events.length > 0 
    ? Math.round((events.filter(e => e.editingStatus === 'Completed').length / events.length) * 100) 
    : 0;
  const deliveryCompletion = events.length > 0 
    ? Math.round((events.filter(e => e.deliveryStatus === 'Completed').length / events.length) * 100) 
    : 0;

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    try {
      await signInWithEmailAndPassword(auth, loginEmail, loginPassword);
      addNotification("Welcome back!", "success");
      setActivePage('dashboard');
    } catch (error: any) {
      setLoginError(error.message);
      addNotification("Login failed. Please check your credentials.", "error");
    }
  };

  const handleGoogleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      addNotification("Signed in with Google", "success");
      setActivePage('dashboard');
    } catch (error: any) {
      console.error("Google login error:", error);
      addNotification("Google sign-in failed.", "error");
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setIsLoggedIn(false);
      setActivePage('login');
    } catch (error) {
      console.error("Error logging out:", error);
    }
  };

  const updateEventStatus = async (eventId: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, 'events', eventId), { status: newStatus });
    } catch (error) {
      console.error("Error updating status:", error);
    }
  };

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-[#FDFCFB] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-accent border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-[#FDFCFB] flex items-center justify-center p-6 md:p-12">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-6xl bg-white rounded-[3rem] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.08)] overflow-hidden flex flex-col md:flex-row min-h-[760px] border border-[#F1EFE9]"
        >
          {/* Left Side: Login Form */}
          <div className="w-full md:w-[45%] p-16 md:p-24 flex flex-col justify-between bg-white">
            <div className="max-w-sm mx-auto w-full">
              <div className="mb-24">
                <div className="flex items-center justify-start">
                  <img 
                    src="/WedFlow Logo W1.png" 
                    alt="WedFlow Logo" 
                    className="w-[250px] h-[94px] object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </div>

              <div className="space-y-3 mb-16">
                <h2 className="text-5xl font-serif font-medium text-ink tracking-tight">Sign In</h2>
                <p className="text-ink/40 text-lg font-light">Access your executive dashboard</p>
              </div>

              <form onSubmit={handleLogin} className="space-y-10">
                {loginError && (
                  <div className="p-4 bg-red-50 border border-red-100 rounded-xl flex items-center gap-3 text-red-600">
                    <AlertCircle size={16} />
                    <p className="text-[10px] font-bold uppercase tracking-widest">{loginError}</p>
                  </div>
                )}
                <div className="space-y-8">
                  <div className="space-y-3">
                    <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Email Address</label>
                    <input 
                      type="email" 
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="admin@wedflow.com"
                      className="w-full px-0 py-4 bg-transparent border-b border-[#F1EFE9] text-ink focus:outline-none focus:border-accent transition-all placeholder:text-ink/10 text-lg font-light"
                    />
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center px-1">
                      <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30">Password</label>
                      <button type="button" className="text-[10px] font-bold uppercase tracking-[0.3em] text-accent hover:text-ink transition-colors">Reset</button>
                    </div>
                    <input 
                      type="password" 
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-0 py-4 bg-transparent border-b border-[#F1EFE9] text-ink focus:outline-none focus:border-accent transition-all placeholder:text-ink/10 text-lg font-light"
                    />
                  </div>
                </div>

                <button 
                  type="submit"
                  className="w-full py-6 bg-ink text-white rounded-full font-bold text-[10px] uppercase tracking-[0.5em] hover:bg-accent transition-all duration-700 shadow-[0_20px_40px_-10px_rgba(0,0,0,0.1)] hover:shadow-[0_20px_40px_-10px_rgba(191,161,113,0.3)] active:scale-[0.98] mt-6"
                >
                  Enter Dashboard
                </button>

                <div className="relative py-4">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-[#F1EFE9]"></div>
                  </div>
                  <div className="relative flex justify-center text-[8px] font-bold uppercase tracking-[0.3em]">
                    <span className="bg-[#FDFCFB] px-4 text-ink/20">Or continue with</span>
                  </div>
                </div>

                <button 
                  type="button"
                  onClick={handleGoogleLogin}
                  className="w-full py-5 bg-white border border-[#D8D1C9] text-ink rounded-full font-bold text-[10px] uppercase tracking-[0.3em] hover:bg-surface transition-all duration-500 flex items-center justify-center gap-3"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                    <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  Sign in with Google
                </button>
              </form>
            </div>

            <div className="mt-16 pt-10 border-t border-[#F1EFE9] max-w-sm mx-auto w-full">
              <p className="text-[9px] uppercase tracking-[0.2em] text-ink/20 leading-loose">
                A fully managed wedding experience system. <br />
                © 2026 WedFlow by JD Wedding Company
              </p>
            </div>
          </div>

          {/* Right Side: Visual Panel */}
          <div className="hidden md:block w-[55%] relative bg-[#FAF9F6] overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-tr from-accent/5 to-transparent z-10"></div>
            <motion.div 
              initial={{ scale: 1.15 }}
              animate={{ scale: 1 }}
              transition={{ duration: 2.5, ease: [0.16, 1, 0.3, 1] }}
              className="w-full h-full"
            >
              <img 
                src="https://picsum.photos/seed/luxury-editorial/1400/1800" 
                alt="Luxury Wedding Atmosphere" 
                className="w-full h-full object-cover grayscale-[0.4] contrast-[1.1] brightness-[0.95]"
                referrerPolicy="no-referrer"
              />
            </motion.div>
            
            <div className="absolute inset-0 z-20">
              <img 
                src="/Cpuple1.jpg" 
                alt="Couple" 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-ink/10"></div>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#FDFCFB] overflow-hidden relative">
      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-ink/60 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 lg:relative lg:translate-x-0 transition-transform duration-500 ease-in-out
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        w-72 bg-ink flex flex-col shadow-2xl
      `}>
        <div className="p-10 mb-6 flex items-center justify-between">
          <div className="flex items-center justify-center flex-1">
            <img 
              src="/WedFlow Logo W1.png" 
              alt="WedFlow Logo" 
              className="w-full max-w-[180px] h-auto object-contain brightness-0 invert opacity-90"
              referrerPolicy="no-referrer"
            />
          </div>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="lg:hidden text-white/60 hover:text-white p-2"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1">
          <SidebarItem 
            icon={LayoutDashboard} 
            label="Dashboard" 
            active={activePage === 'dashboard'} 
            onClick={() => { setActivePage('dashboard'); setIsSidebarOpen(false); }} 
          />
          <SidebarItem 
            icon={Calendar} 
            label="Events" 
            active={activePage === 'events' || activePage === 'event-detail'} 
            onClick={() => { setActivePage('events'); setIsSidebarOpen(false); }} 
          />
          <SidebarItem 
            icon={Users} 
            label="Resources" 
            active={activePage === 'resources'} 
            onClick={() => { setActivePage('resources'); setIsSidebarOpen(false); }} 
          />
          <SidebarItem 
            icon={ImageIcon} 
            label="Photo Selection" 
            active={activePage === 'photo-selection'} 
            onClick={() => { setActivePage('photo-selection'); setIsSidebarOpen(false); }} 
          />
          <SidebarItem 
            icon={User} 
            label="Profile" 
            active={activePage === 'profile'} 
            onClick={() => { setActivePage('profile'); setIsSidebarOpen(false); }} 
          />
        </nav>

        <div className="p-12 border-t border-white/20 space-y-10">
          <button 
            onClick={() => { setActivePage('profile'); setIsSidebarOpen(false); }}
            className="flex items-center gap-5 group text-left w-full"
          >
            <div className="w-12 h-12 rounded-full bg-white/10 border border-white/30 flex items-center justify-center overflow-hidden shadow-inner group-hover:border-accent transition-all">
              <img src={userProfile.avatar} alt="Admin" className="w-full h-full object-cover grayscale opacity-80 group-hover:grayscale-0 group-hover:opacity-100 transition-all" />
            </div>
            <div>
              <p className="text-xs font-bold text-white tracking-widest uppercase group-hover:text-accent transition-all">{userProfile.fullName}</p>
              <p className="text-[8px] text-white/60 uppercase tracking-[0.3em] font-bold mt-1">{userProfile.role}</p>
            </div>
          </button>
          
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-4 px-0 py-2 text-white/50 hover:text-accent transition-all duration-500 group"
          >
            <LogOut size={14} className="group-hover:rotate-12 transition-transform duration-500" />
            <span className="text-[8px] font-bold uppercase tracking-[0.5em]">Terminate Session</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto relative">
        {/* Header */}
        <header className="sticky top-0 bg-[#FDFCFB]/90 backdrop-blur-2xl z-30 px-6 md:px-16 py-6 md:py-10 flex items-center justify-between border-b border-[#D8D1C9]">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden p-2 text-ink/60 hover:text-accent transition-colors"
            >
              <Menu size={24} />
            </button>
            <h2 className="text-xl md:text-3xl font-serif font-bold text-ink tracking-tight">
              {activePage === 'dashboard' ? 'Operations Overview' : 
               activePage === 'event-detail' ? 'Event Management' : 
               activePage.charAt(0).toUpperCase() + activePage.slice(1).replace('-', ' ')}
            </h2>
          </div>
          <div className="flex items-center gap-4 md:gap-10">
            <div className="relative group hidden sm:block">
              <Search size={14} className="absolute left-5 top-1/2 -translate-y-1/2 text-ink/50 group-focus-within:text-accent transition-colors duration-500" />
              <input 
                type="text" 
                placeholder="Search records..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-14 pr-8 py-4 bg-white border border-[#D8D1C9] rounded-full text-[10px] font-bold uppercase tracking-[0.3em] focus:outline-none focus:ring-2 focus:ring-accent/20 w-40 md:w-80 transition-all duration-500 placeholder:text-ink/40 text-ink"
              />
            </div>
            <div className="flex items-center gap-3 md:gap-5 relative">
              <button 
                onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                className="p-3 md:p-4 text-ink/50 hover:text-accent transition-all duration-500 relative bg-white border border-[#D8D1C9] rounded-full hover:shadow-lg hover:shadow-accent/5"
              >
                <Bell size={16} />
                {notifications.length > 0 && (
                  <span className="absolute top-3 md:top-4 right-3 md:right-4 w-1.5 h-1.5 bg-accent rounded-full border-2 border-[#FDFCFB]"></span>
                )}
              </button>

              <AnimatePresence>
                {isNotificationsOpen && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute top-full right-0 mt-4 w-80 bg-white rounded-2xl shadow-2xl border border-border overflow-hidden z-50"
                  >
                    <div className="p-6 border-b border-border flex items-center justify-between bg-surface/30">
                      <h4 className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink">Notifications</h4>
                      <button 
                        onClick={() => setNotifications([])}
                        className="text-[8px] font-bold uppercase tracking-widest text-accent hover:text-ink transition-colors"
                      >
                        Clear All
                      </button>
                    </div>
                    <div className="max-h-96 overflow-y-auto divide-y divide-border">
                      {notifications.length > 0 ? notifications.map((notif) => (
                        <div key={notif.id} className="p-6 hover:bg-surface/20 transition-colors">
                          <div className="flex items-start gap-4">
                            <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                              notif.type === 'success' ? 'bg-emerald-500' : 
                              notif.type === 'error' ? 'bg-red-500' : 'bg-accent'
                            }`}></div>
                            <div className="space-y-1">
                              <p className="text-xs font-medium text-ink leading-relaxed">{notif.message}</p>
                              <p className="text-[8px] font-bold text-ink/30 uppercase tracking-widest">{notif.time}</p>
                            </div>
                          </div>
                        </div>
                      )) : (
                        <div className="p-12 text-center space-y-4">
                          <div className="w-12 h-12 bg-surface rounded-full flex items-center justify-center mx-auto text-ink/10">
                            <Bell size={24} />
                          </div>
                          <p className="text-[10px] font-bold uppercase tracking-widest text-ink/30">No new notifications</p>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <div className="px-6 md:px-16 py-8 md:py-12 max-w-[1600px] mx-auto">
          <AnimatePresence mode="wait">
            {activePage === 'dashboard' && (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-20"
              >
                {/* Summary Cards */}
                <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-10">
                  {[
                    { label: 'Total Weddings', value: totalWeddings.toString().padStart(2, '0'), trend: 'Active Portfolio', icon: Calendar },
                    { label: 'Selection Pending', value: selectionPending.toString().padStart(2, '0'), trend: 'Client Action Required', icon: ImageIcon },
                    { label: 'Editing Pending', value: editingPending.toString().padStart(2, '0'), trend: 'In Post-Production', icon: Scissors },
                    { label: 'Delivered', value: deliveredCount.toString().padStart(2, '0'), trend: 'Completed this year', icon: CheckCircle2 },
                  ].map((stat, i) => (
                    <div key={i} className="premium-card p-8 md:p-12 group hover:border-accent/60 transition-all duration-700 bg-white shadow-[0_25px_60px_-15px_rgba(0,0,0,0.08)] border-[#D8D1C9]">
                      <div className="flex justify-between items-start mb-6 md:mb-10">
                        <p className="text-[9px] uppercase tracking-[0.4em] text-ink/60 font-bold">{stat.label}</p>
                        <div className="w-8 h-8 rounded-full bg-surface flex items-center justify-center text-accent/60 group-hover:text-accent transition-all duration-500">
                          <stat.icon size={14} />
                        </div>
                      </div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-4xl md:text-6xl font-serif font-bold tracking-tighter text-ink">{stat.value}</span>
                      </div>
                      <div className="h-px w-10 bg-accent/40 mt-6 md:mt-10 mb-4 md:mb-5"></div>
                      <p className="text-[8px] text-ink/70 font-bold uppercase tracking-[0.3em]">{stat.trend}</p>
                    </div>
                  ))}
                </section>

                <div className="grid grid-cols-12 gap-10 md:gap-20">
                  {/* Recent Weddings Section */}
                  <section className="col-span-12 lg:col-span-8 space-y-10">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-6">
                        <h4 className="text-[10px] font-bold uppercase tracking-[0.5em] text-ink/60 whitespace-nowrap">Recent Weddings</h4>
                        <div className="h-px w-20 md:w-40 bg-border/80"></div>
                      </div>
                      <button onClick={() => setActivePage('events')} className="text-[9px] font-bold uppercase tracking-[0.3em] text-accent hover:text-ink transition-all duration-500">
                        View Archive
                      </button>
                    </div>
                    
                    <div className="premium-card overflow-x-auto border-[#D8D1C9] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.08)]">
                      <table className="w-full text-left border-collapse min-w-[600px]">
                        <thead>
                          <tr className="bg-surface/70 border-b border-[#D8D1C9]">
                            <th className="px-6 md:px-10 py-6 text-[8px] uppercase tracking-[0.4em] font-bold text-ink/60">Couple</th>
                            <th className="px-6 md:px-10 py-6 text-[8px] uppercase tracking-[0.4em] font-bold text-ink/60">Venue</th>
                            <th className="px-6 md:px-10 py-6 text-[8px] uppercase tracking-[0.4em] font-bold text-ink/60 hidden sm:table-cell">Date</th>
                            <th className="px-6 md:px-10 py-6 text-[8px] uppercase tracking-[0.4em] font-bold text-ink/60 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#D8D1C9]/60">
                          {filteredEvents.length > 0 ? filteredEvents.slice(0, 5).map((event) => (
                            <tr 
                              key={event.id} 
                              onClick={() => navigateToEvent(event.id)}
                              className="hover:bg-surface/40 transition-all duration-500 group cursor-pointer"
                            >
                              <td className="px-6 md:px-10 py-6 md:py-8">
                                <p className="text-lg md:text-xl font-serif font-bold text-ink group-hover:text-accent transition-all duration-500">{event.couple}</p>
                              </td>
                              <td className="px-6 md:px-10 py-6 md:py-8">
                                <p className="text-[11px] text-ink/80 font-bold tracking-wide">{event.venue}</p>
                              </td>
                              <td className="px-6 md:px-10 py-6 md:py-8 hidden sm:table-cell">
                                <p className="text-[11px] text-ink/80 font-bold tracking-wide">{event.date}</p>
                              </td>
                              <td className="px-6 md:px-10 py-6 md:py-8 text-right">
                                <Badge status={event.status} />
                              </td>
                            </tr>
                          )) : (
                            <tr>
                              <td colSpan={4} className="px-10 py-20 text-center">
                                <div className="flex flex-col items-center gap-4">
                                  <Calendar size={32} className="text-ink/10" />
                                  <p className="text-[10px] uppercase tracking-widest text-ink/30 font-bold">No recent activity found</p>
                                </div>
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* Sidebar Content */}
                  <div className="col-span-12 lg:col-span-4 space-y-16">
                    {/* Workflow Snapshot */}
                    <section className="space-y-10">
                      <div className="flex items-center gap-6">
                        <h4 className="text-[10px] font-bold uppercase tracking-[0.5em] text-ink/60 whitespace-nowrap">Workflow</h4>
                        <div className="h-px w-full bg-border/80"></div>
                      </div>
                      <div className="space-y-6">
                        {[
                          { label: 'Client Photo Selection', value: `${selectionCompletion}%`, color: 'bg-accent' },
                          { label: 'Cinematic Color Grading', value: `${editingCompletion}%`, color: 'bg-ink' },
                          { label: 'Luxury Album Production', value: `${deliveryCompletion}%`, color: 'bg-emerald-500' },
                        ].map((item, i) => (
                          <div key={i} className="premium-card p-8 bg-white border-[#D8D1C9]">
                            <div className="flex justify-between items-center mb-5">
                              <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-ink/70">{item.label}</p>
                              <span className="text-[10px] font-bold text-ink tracking-widest">{item.value}</span>
                            </div>
                            <div className="h-[4px] w-full bg-surface rounded-full overflow-hidden">
                              <div className={`h-full ${item.color} transition-all duration-1000 ease-in-out`} style={{ width: item.value }}></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* Resource Availability */}
                    <section className="space-y-10">
                      <div className="flex items-center gap-6">
                        <h4 className="text-[10px] font-bold uppercase tracking-[0.5em] text-ink/60 whitespace-nowrap">Resources</h4>
                        <div className="h-px w-full bg-border/80"></div>
                      </div>
                      <div className="premium-card p-8 divide-y divide-[#D8D1C9]/60 border-[#D8D1C9]">
                        {resources.length > 0 ? resources.slice(0, 3).map((resource, i) => (
                          <div key={i} className="py-6 first:pt-0 last:pb-0 flex items-center justify-between group">
                            <div className="flex items-center gap-5">
                              <div className="w-12 h-12 rounded-full bg-surface border border-[#D8D1C9] overflow-hidden shadow-sm">
                                <img src={`https://i.pravatar.cc/100?u=${resource.name}`} alt={resource.name} className="w-full h-full object-cover grayscale opacity-80 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-700" referrerPolicy="no-referrer" />
                              </div>
                              <div>
                                <p className="text-xs font-bold text-ink tracking-wide">{resource.name}</p>
                                <p className="text-[8px] text-ink/60 uppercase tracking-[0.3em] font-bold mt-0.5">{resource.role}</p>
                              </div>
                            </div>
                            <div className="flex flex-col items-end">
                              <div className={`w-2.5 h-2.5 rounded-full ${resource.availability === 'High' ? 'bg-emerald-600' : 'bg-amber-600'} mb-1 shadow-sm`}></div>
                              <p className="text-[7px] uppercase tracking-widest text-ink/60 font-bold">{resource.availability === 'High' ? 'In Studio' : 'On Location'}</p>
                            </div>
                          </div>
                        )) : (
                          <div className="py-10 text-center">
                            <p className="text-[10px] uppercase tracking-widest text-ink/30 font-bold">No resources active</p>
                          </div>
                        )}
                      </div>
                    </section>
                  </div>
                </div>
              </motion.div>
            )}

            {activePage === 'events' && (
              <motion.div
                key="events"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <h3 className="text-3xl md:text-4xl font-light tracking-tight">Wedding <span className="italic font-serif">Events</span></h3>
                  <div className="flex gap-3 w-full sm:w-auto">
                    <button className="premium-button premium-button-outline flex-1 sm:flex-none">Filter</button>
                    <button 
                      onClick={() => setIsAddEventModalOpen(true)}
                      className="premium-button premium-button-primary flex-1 sm:flex-none"
                    >
                      Add Event
                    </button>
                  </div>
                </div>

                {filteredEvents.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
                    {filteredEvents.map((event) => (
                      <div 
                        key={event.id} 
                        onClick={() => navigateToEvent(event.id)}
                        className="premium-card group cursor-pointer hover:shadow-xl transition-all duration-500"
                      >
                        <div className="h-48 bg-surface relative overflow-hidden">
                          <img 
                            src={`https://picsum.photos/seed/${event.id}/800/600`} 
                            alt={event.couple} 
                            className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-700"
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute top-4 right-4">
                            <Badge status={event.status} />
                          </div>
                        </div>
                        <div className="p-8">
                          <h4 className="text-2xl font-serif font-medium mb-2 group-hover:text-accent transition-colors">{event.couple}</h4>
                          <p className="text-sm text-ink/40 mb-6 flex items-center gap-1"><MapPin size={14} /> {event.venue}, {event.city}</p>
                          
                          <div className="pt-6 border-t border-border flex items-center justify-between">
                            <div className="flex -space-x-2">
                              {[1, 2, 3].map(i => (
                                <div key={i} className="w-8 h-8 rounded-full border-2 border-white bg-surface flex items-center justify-center overflow-hidden">
                                  <img src={`https://i.pravatar.cc/100?u=${event.id}${i}`} alt="team" referrerPolicy="no-referrer" />
                                </div>
                              ))}
                              <div className="w-8 h-8 rounded-full border-2 border-white bg-accent/10 flex items-center justify-center text-[10px] font-bold text-accent">+2</div>
                            </div>
                            <span className="text-xs font-semibold text-ink/60 uppercase tracking-widest">{event.date}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="premium-card p-20 text-center space-y-6">
                    <div className="w-20 h-20 bg-surface rounded-full flex items-center justify-center mx-auto text-ink/20">
                      <Calendar size={40} />
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-2xl font-serif text-ink">No Events Found</h4>
                      <p className="text-ink/40 max-w-md mx-auto">Your event calendar is currently empty. Start by adding your first wedding record.</p>
                    </div>
                    <button 
                      onClick={() => setIsAddEventModalOpen(true)}
                      className="premium-button premium-button-primary"
                    >
                      Add Your First Event
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {activePage === 'event-detail' && selectedEvent && (
              <motion.div
                key="event-detail"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-12"
              >
                {/* Hero Header Section */}
                <div className="relative">
                  <div className="flex items-center justify-between mb-8">
                    <button 
                      onClick={() => setActivePage('events')}
                      className="group flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-accent hover:text-ink transition-colors"
                    >
                      <ChevronRight size={14} className="rotate-180 transition-transform group-hover:-translate-x-1" /> 
                      Back to Events
                    </button>
                    <div className="flex gap-3">
                      {isEditingEventDetail ? (
                        <>
                          <button 
                            onClick={() => setIsEditingEventDetail(false)}
                            className="premium-button premium-button-outline px-8"
                          >
                            Cancel
                          </button>
                          <button 
                            onClick={handleSaveEventDetail}
                            className="premium-button premium-button-primary px-8"
                          >
                            Save Changes
                          </button>
                        </>
                      ) : (
                        <>
                          <select 
                            value={selectedEvent.status}
                            onChange={(e) => updateEventStatus(selectedEvent.id, e.target.value)}
                            className="premium-button premium-button-outline bg-transparent outline-none cursor-pointer"
                          >
                            <option value="Upcoming">Upcoming</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Selection">Selection</option>
                            <option value="Editing">Editing</option>
                            <option value="Delivered">Delivered</option>
                          </select>
                          <button 
                            onClick={handleEditEventDetail}
                            className="premium-button premium-button-primary px-8"
                          >
                            Edit Record
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-12 border-b border-border">
                    <div className="max-w-2xl">
                      <div className="flex items-center gap-4 mb-6">
                        <Badge status={selectedEvent.status} />
                        <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30">Event ID: WF-{selectedEvent.id}024</span>
                      </div>
                      <h3 className="text-4xl md:text-6xl lg:text-7xl font-serif font-medium tracking-tight leading-[1.1] text-ink">
                        {selectedEvent.couple}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-8 gap-y-4 mt-8 text-ink/60">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-surface flex items-center justify-center text-accent">
                            <Calendar size={16} />
                          </div>
                          <span className="text-sm font-medium tracking-wide">{selectedEvent.date}</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-surface flex items-center justify-center text-accent">
                            <MapPin size={16} />
                          </div>
                          <span className="text-sm font-medium tracking-wide">{selectedEvent.venue}, {selectedEvent.city}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex flex-col items-start lg:items-end gap-6 w-full lg:w-auto">
                      <div className="flex -space-x-3">
                        {[1, 2, 3, 4].map(i => (
                          <div key={i} className="w-10 h-10 md:w-12 md:h-12 rounded-full border-4 border-background bg-surface overflow-hidden shadow-sm">
                            <img src={`https://i.pravatar.cc/100?u=team${i}`} alt="team" className="w-full h-full object-cover" />
                          </div>
                        ))}
                        <div className="w-10 h-10 md:w-12 md:h-12 rounded-full border-4 border-background bg-accent text-white flex items-center justify-center text-[10px] md:text-xs font-bold shadow-sm">+2</div>
                      </div>

                      {/* Quick Actions */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-row gap-3 w-full lg:w-auto">
                        <button 
                          onClick={() => {
                            if (selectedEvent.selectionLink) {
                              window.open(selectedEvent.selectionLink, '_blank');
                              addNotification("Opening selection portal...", "success");
                            } else {
                              addNotification("Selection link not available for this event.", "error");
                            }
                          }}
                          className={`flex items-center justify-center lg:justify-start gap-2.5 px-4 py-3 md:py-2.5 bg-white border border-border rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all group w-full lg:w-auto ${
                            selectedEvent.selectionLink ? 'text-ink/60 hover:text-accent hover:border-accent/40 hover:shadow-sm' : 'text-ink/20 cursor-not-allowed'
                          }`}
                        >
                          <Send size={14} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                          Send Selection
                        </button>
                        <button 
                          onClick={() => {
                            if (selectedEvent.driveLink) {
                              window.open(selectedEvent.driveLink, '_blank');
                              addNotification("Opening event drive...", "success");
                            } else {
                              addNotification("Drive link not available for this event.", "error");
                            }
                          }}
                          className={`flex items-center justify-center lg:justify-start gap-2.5 px-4 py-3 md:py-2.5 bg-white border border-border rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all group w-full lg:w-auto ${
                            selectedEvent.driveLink ? 'text-ink/60 hover:text-accent hover:border-accent/40 hover:shadow-sm' : 'text-ink/20 cursor-not-allowed'
                          }`}
                        >
                          <FolderOpen size={14} />
                          Open Drive
                        </button>
                        <button 
                          onClick={() => {
                            setNewEditorName(selectedEvent.editor || '');
                            setIsAssigningEditor(true);
                          }}
                          className="flex items-center justify-center lg:justify-start gap-2.5 px-4 py-3 md:py-2.5 bg-white border border-border rounded-lg text-[10px] font-bold uppercase tracking-widest text-ink/60 hover:text-accent hover:border-accent/40 hover:shadow-sm transition-all group w-full lg:w-auto"
                        >
                          <UserPlus size={14} />
                          Assign Editor
                        </button>
                        <button 
                          onClick={() => {
                            if (selectedEvent.clientPhone) {
                              window.location.href = `tel:${selectedEvent.clientPhone}`;
                              addNotification("Initiating call...", "info");
                            } else if (selectedEvent.clientEmail) {
                              window.location.href = `mailto:${selectedEvent.clientEmail}`;
                              addNotification("Opening email client...", "info");
                            } else {
                              addNotification("No contact information available for this client.", "error");
                            }
                          }}
                          className={`flex items-center justify-center lg:justify-start gap-2.5 px-4 py-3 md:py-2.5 bg-white border border-border rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all group w-full lg:w-auto ${
                            (selectedEvent.clientPhone || selectedEvent.clientEmail) ? 'text-ink/60 hover:text-accent hover:border-accent/40 hover:shadow-sm' : 'text-ink/20 cursor-not-allowed'
                          }`}
                        >
                          <Phone size={14} />
                          Contact Client
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-12">
                  {/* Main Content Area */}
                  <div className="col-span-12 lg:col-span-8 space-y-12">
                    
                    {/* Information Grid */}
                    <section className="space-y-6">
                      <div className="flex items-center gap-4">
                        <h4 className="text-[10px] font-bold uppercase tracking-[0.4em] text-ink/30 whitespace-nowrap">Core Information</h4>
                        <div className="h-px w-full bg-border/50"></div>
                      </div>
                      
                      <div className="premium-card">
                        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border">
                          <div className="p-6 md:p-10 space-y-8 md:space-y-10">
                            <div>
                              <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-ink/30 mb-3">Primary Client (Bride)</label>
                              {isEditingEventDetail ? (
                                <input 
                                  type="text"
                                  value={tempEventDetail.bride}
                                  onChange={(e) => setTempEventDetail({...tempEventDetail, bride: e.target.value})}
                                  className="w-full bg-surface/50 border border-border rounded-lg px-4 py-2 text-sm font-medium text-ink focus:outline-none focus:border-accent"
                                />
                              ) : (
                                <p className="text-lg md:text-xl font-serif font-medium text-ink">{selectedEvent.bride}</p>
                              )}
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-ink/30 mb-3">Secondary Client (Groom)</label>
                              {isEditingEventDetail ? (
                                <input 
                                  type="text"
                                  value={tempEventDetail.groom}
                                  onChange={(e) => setTempEventDetail({...tempEventDetail, groom: e.target.value})}
                                  className="w-full bg-surface/50 border border-border rounded-lg px-4 py-2 text-sm font-medium text-ink focus:outline-none focus:border-accent"
                                />
                              ) : (
                                <p className="text-lg md:text-xl font-serif font-medium text-ink">{selectedEvent.groom}</p>
                              )}
                            </div>
                          </div>
                          <div className="p-6 md:p-10 space-y-8 md:space-y-10">
                            <div>
                              <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-ink/30 mb-3">Primary Contact</label>
                              <p className="text-lg md:text-xl font-serif font-medium text-ink">{selectedEvent.bride}</p>
                              {isEditingEventDetail ? (
                                <div className="space-y-2 mt-2">
                                  <input 
                                    type="email"
                                    value={tempEventDetail.clientEmail}
                                    onChange={(e) => setTempEventDetail({...tempEventDetail, clientEmail: e.target.value})}
                                    className="w-full bg-surface/50 border border-border rounded-lg px-4 py-2 text-[10px] font-medium text-ink focus:outline-none focus:border-accent"
                                    placeholder="Email Address"
                                  />
                                  <input 
                                    type="tel"
                                    value={tempEventDetail.clientPhone}
                                    onChange={(e) => setTempEventDetail({...tempEventDetail, clientPhone: e.target.value})}
                                    className="w-full bg-surface/50 border border-border rounded-lg px-4 py-2 text-[10px] font-medium text-ink focus:outline-none focus:border-accent"
                                    placeholder="Phone Number"
                                  />
                                </div>
                              ) : (
                                <>
                                  {selectedEvent.clientEmail && <p className="text-xs text-accent mt-1 font-medium">{selectedEvent.clientEmail}</p>}
                                  {selectedEvent.clientPhone && <p className="text-xs text-ink/40 mt-0.5 font-medium">{selectedEvent.clientPhone}</p>}
                                </>
                              )}
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-ink/30 mb-3">Location Context</label>
                              {isEditingEventDetail ? (
                                <input 
                                  type="text"
                                  value={tempEventDetail.city}
                                  onChange={(e) => setTempEventDetail({...tempEventDetail, city: e.target.value})}
                                  className="w-full bg-surface/50 border border-border rounded-lg px-4 py-2 text-sm font-medium text-ink focus:outline-none focus:border-accent"
                                />
                              ) : (
                                <p className="text-lg md:text-xl font-serif font-medium text-ink">{selectedEvent.city}, UK</p>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="px-6 md:px-10 py-6 md:py-8 bg-surface/30 border-t border-border">
                          <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-ink/30 mb-3">Venue Logistics</label>
                          {isEditingEventDetail ? (
                            <input 
                              type="text"
                              value={tempEventDetail.venue}
                              onChange={(e) => setTempEventDetail({...tempEventDetail, venue: e.target.value})}
                              className="w-full bg-surface/50 border border-border rounded-lg px-4 py-2 text-sm font-medium text-ink focus:outline-none focus:border-accent"
                            />
                          ) : (
                            <p className="text-base md:text-lg font-medium text-ink/80">{selectedEvent.venue}</p>
                          )}
                        </div>
                      </div>
                    </section>

                    {/* Team Section */}
                    <section className="space-y-6">
                      <div className="flex items-center gap-4">
                        <h4 className="text-[10px] font-bold uppercase tracking-[0.4em] text-ink/30 whitespace-nowrap">Assigned Creative Team</h4>
                        <div className="h-px w-full bg-border/50"></div>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
                        {[
                          { role: 'Lead Photographer', name: selectedEvent.photographer, icon: Camera, key: 'photographer' },
                          { role: 'Cinematographer', name: selectedEvent.videographer, icon: Video, key: 'videographer' },
                          { role: 'Post-Production', name: selectedEvent.editor, icon: Scissors, key: 'editor' },
                          { role: 'Aerial Specialist', name: selectedEvent.drone, icon: Wind, key: 'drone' },
                          { role: 'Art Director', name: selectedEvent.albumDesigner, icon: BookOpen, key: 'albumDesigner' },
                        ].map((member, i) => (
                          <div key={i} className="premium-card p-6 flex items-center gap-5 group hover:border-accent/50 transition-all duration-500">
                            <div className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-surface border border-border flex items-center justify-center text-accent group-hover:bg-accent group-hover:text-white transition-all duration-500">
                              <member.icon size={20} />
                            </div>
                            <div className="flex-1">
                              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink/30 mb-0.5">{member.role}</p>
                              {isEditingEventDetail ? (
                                <input 
                                  type="text"
                                  value={tempEventDetail[member.key as keyof typeof tempEventDetail] as string}
                                  onChange={(e) => setTempEventDetail({...tempEventDetail, [member.key]: e.target.value})}
                                  className="w-full bg-transparent border-none focus:ring-0 text-sm md:text-base font-semibold text-ink p-0"
                                />
                              ) : (
                                <p className="text-sm md:text-base font-semibold text-ink">{member.name}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* Notes Section */}
                    <section className="space-y-6">
                      <div className="flex items-center gap-4">
                        <h4 className="text-[10px] font-bold uppercase tracking-[0.4em] text-ink/30 whitespace-nowrap">Operational Notes</h4>
                        <div className="h-px w-full bg-border/50"></div>
                      </div>
                      <div className="premium-card p-6 md:p-10 bg-surface/20">
                        <div className="relative">
                          <div className="absolute -left-4 top-0 bottom-0 w-1 bg-accent/30 rounded-full"></div>
                          {isEditingEventDetail ? (
                            <textarea 
                              value={tempEventDetail.notes}
                              onChange={(e) => setTempEventDetail({...tempEventDetail, notes: e.target.value})}
                              className="w-full bg-transparent border-none focus:ring-0 text-lg md:text-xl font-serif italic text-ink/70 leading-relaxed pl-6 min-h-[150px] resize-none"
                              placeholder="Enter operational notes here..."
                            />
                          ) : (
                            <p className="text-lg md:text-xl font-serif italic text-ink/70 leading-relaxed pl-6">
                              "{selectedEvent.notes || 'No notes available for this event.'}"
                            </p>
                          )}
                        </div>
                      </div>
                    </section>
                  </div>

                  {/* Sidebar Area */}
                  <div className="col-span-12 lg:col-span-4 space-y-12">
                    
                    {/* Workflow Section */}
                    <section className="space-y-6">
                      <div className="flex items-center gap-4">
                        <h4 className="text-[10px] font-bold uppercase tracking-[0.4em] text-ink/30 whitespace-nowrap">Workflow</h4>
                        <div className="h-px w-full bg-border/50"></div>
                      </div>
                      
                      <div className="premium-card p-8">
                        <div className="space-y-10 relative">
                          {/* Timeline Line */}
                          <div className="absolute left-[11px] top-2 bottom-2 w-px bg-border"></div>
                          
                          {[
                            { label: 'Asset Selection', status: selectedEvent.selectionStatus || 'Pending', key: 'selectionStatus' },
                            { label: 'Culling & Editing', status: selectedEvent.editingStatus || 'Pending', key: 'editingStatus' },
                            { label: 'Final Delivery', status: selectedEvent.deliveryStatus || 'Pending', key: 'deliveryStatus' },
                          ].map((step, i) => (
                            <div key={i} className="relative flex items-start gap-6 group">
                              <div className={`mt-1.5 w-6 h-6 rounded-full border-4 border-white shadow-sm z-10 flex items-center justify-center transition-all duration-500 ${
                                step.status === 'Completed' ? 'bg-emerald-500 text-white' : 
                                step.status === 'In Progress' ? 'bg-amber-500 text-white animate-pulse' : 'bg-border text-white'
                              }`}>
                                {step.status === 'Completed' && <CheckCircle2 size={10} />}
                              </div>
                              <div className="flex-1">
                                <div className="flex justify-between items-baseline mb-1">
                                  <p className={`text-sm font-bold tracking-wide ${step.status === 'Pending' ? 'text-ink/30' : 'text-ink'}`}>{step.label}</p>
                                  {isEditingEventDetail && (
                                    <select 
                                      value={tempEventDetail[step.key as keyof typeof tempEventDetail] as string}
                                      onChange={(e) => setTempEventDetail({...tempEventDetail, [step.key]: e.target.value})}
                                      className="text-[9px] font-bold text-accent uppercase bg-transparent border-none focus:ring-0 cursor-pointer p-0"
                                    >
                                      <option value="Pending">Pending</option>
                                      <option value="In Progress">In Progress</option>
                                      <option value="Completed">Completed</option>
                                    </select>
                                  )}
                                </div>
                                <p className={`text-[10px] font-bold uppercase tracking-widest ${
                                  step.status === 'Completed' ? 'text-emerald-600' : 
                                  step.status === 'In Progress' ? 'text-amber-600' : 'text-ink/20'
                                }`}>{step.status}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </section>

                    {/* Asset Links Section */}
                    <section className="space-y-6">
                      <div className="flex items-center gap-4">
                        <h4 className="text-[10px] font-bold uppercase tracking-[0.4em] text-ink/30 whitespace-nowrap">Digital Assets</h4>
                        <div className="h-px w-full bg-border/50"></div>
                      </div>
                      
                      <div className="space-y-3">
                        {[
                          { label: 'Production Drive', url: selectedEvent.driveLink, icon: ExternalLink, color: 'text-purple-500' },
                          { label: 'Selection Portal', url: selectedEvent.selectionLink, icon: CheckCircle2, color: 'text-emerald-500' },
                        ].map((link, i) => (
                          <div key={i} className="space-y-2">
                            <button 
                              onClick={() => link.url ? window.open(link.url, '_blank') : alert(`${link.label} not available.`)}
                              className={`w-full premium-card p-5 flex items-center justify-between group transition-all duration-500 ${
                                link.url ? 'hover:bg-ink hover:text-white' : 'opacity-50 cursor-not-allowed'
                              }`}
                            >
                              <div className="flex items-center gap-4">
                                <div className={`w-10 h-10 rounded-lg bg-surface flex items-center justify-center group-hover:bg-white/10 transition-colors`}>
                                  <link.icon size={18} className={link.color} />
                                </div>
                                <span className="text-sm font-bold tracking-wide">{link.label}</span>
                              </div>
                              {link.url && <ChevronRight size={16} className="text-ink/20 group-hover:text-white/40 transition-all group-hover:translate-x-1" />}
                            </button>
                            
                            {isEditingEventDetail && (
                              <div className="px-2">
                                <input 
                                  type="url" 
                                  value={i === 0 ? tempEventDetail.driveLink : tempEventDetail.selectionLink}
                                  onChange={(e) => setTempEventDetail({...tempEventDetail, [i === 0 ? 'driveLink' : 'selectionLink']: e.target.value})}
                                  className="w-full px-4 py-2 bg-surface/50 border border-border rounded-lg text-[10px] text-ink focus:outline-none focus:border-accent transition-all"
                                  placeholder={`Enter ${link.label} URL...`}
                                />
                              </div>
                            )}
                          </div>
                        ))}

                        {isEditingEventDetail && (
                          <div className="pt-4 space-y-4">
                            <div className="h-px w-full bg-border/30"></div>
                            <div className="space-y-2">
                              <label className="text-[9px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Client Email</label>
                              <input 
                                type="email" 
                                value={tempEventDetail.clientEmail}
                                onChange={(e) => setTempEventDetail({...tempEventDetail, clientEmail: e.target.value})}
                                className="w-full px-4 py-2 bg-surface/50 border border-border rounded-lg text-[10px] text-ink focus:outline-none focus:border-accent transition-all"
                                placeholder="Client Email"
                              />
                            </div>
                            <div className="space-y-2">
                              <label className="text-[9px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Client Phone</label>
                              <input 
                                type="tel" 
                                value={tempEventDetail.clientPhone}
                                onChange={(e) => setTempEventDetail({...tempEventDetail, clientPhone: e.target.value})}
                                className="w-full px-4 py-2 bg-surface/50 border border-border rounded-lg text-[10px] text-ink focus:outline-none focus:border-accent transition-all"
                                placeholder="Client Phone"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </section>

                    {/* Management Card */}
                    <div className="premium-card p-10 bg-ink text-white relative overflow-hidden">
                      <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-accent/20 rounded-full blur-3xl"></div>
                      <div className="relative z-10">
                        <h4 className="text-2xl font-serif mb-4">Operational Support</h4>
                        <p className="text-sm text-white/50 mb-8 leading-relaxed">
                          For high-priority adjustments or team reassignments, please initiate a formal request with the Creative Director.
                        </p>
                        <button className="w-full py-4 rounded-full bg-accent text-ink font-bold text-[10px] uppercase tracking-[0.2em] hover:bg-white transition-all duration-500 shadow-lg shadow-accent/20">
                          Contact Director
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activePage === 'resources' && (
              <motion.div
                key="resources"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-4xl font-light tracking-tight">Team <span className="italic font-serif">Resources</span></h3>
                  <div className="flex gap-4">
                    <select 
                      value={resourceFilter}
                      onChange={(e) => setResourceFilter(e.target.value)}
                      className="premium-button premium-button-outline bg-transparent outline-none cursor-pointer"
                    >
                      <option value="All">All Categories</option>
                      <option value="Photographer">Photographers</option>
                      <option value="Videographer">Videographers</option>
                      <option value="Editor">Editors</option>
                      <option value="Designer">Designers</option>
                    </select>
                    <button 
                      onClick={() => setIsAddResourceModalOpen(true)}
                      className="premium-button premium-button-primary"
                    >
                      Add Resource
                    </button>
                  </div>
                </div>

                {filteredResources.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {filteredResources.map((resource, i) => (
                      <div key={i} className="premium-card p-8 flex items-start justify-between group hover:border-accent/30 transition-all">
                        <div className="flex items-center gap-6">
                          <div className="w-20 h-20 rounded-2xl bg-surface border border-border overflow-hidden">
                            <img 
                              src={`https://i.pravatar.cc/150?u=${resource.name}`} 
                              alt={resource.name} 
                              referrerPolicy="no-referrer"
                            />
                          </div>
                          <div>
                            <h4 className="text-xl font-semibold group-hover:text-accent transition-colors">{resource.name}</h4>
                            <p className="text-sm text-ink/40 mb-4">{resource.role}</p>
                            <div className="flex flex-wrap gap-2">
                              <span className="px-2 py-1 bg-surface text-[10px] font-bold uppercase tracking-wider rounded border border-border">{resource.city}</span>
                              <span className={`px-2 py-1 text-[10px] font-bold uppercase tracking-wider rounded border ${
                                resource.availability === 'High' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                                resource.availability === 'Medium' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                                'bg-red-50 text-red-600 border-red-100'
                              }`}>Avail: {resource.availability}</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="flex items-center justify-end gap-1 text-accent mb-2">
                            <span className="text-sm font-bold">{resource.rating || '5.0'}</span>
                            <AlertCircle size={14} fill="currentColor" className="text-accent" />
                          </div>
                          <p className="text-[10px] uppercase tracking-widest text-ink/30 font-bold">Turnaround</p>
                          <p className="text-sm font-medium">{resource.speed}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="premium-card p-20 text-center space-y-6">
                    <div className="w-20 h-20 bg-surface rounded-full flex items-center justify-center mx-auto text-ink/20">
                      <Users size={40} />
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-2xl font-serif text-ink">No Resources Found</h4>
                      <p className="text-ink/40 max-w-md mx-auto">Your creative team directory is currently empty. Start by adding your first photographer, videographer, or editor.</p>
                    </div>
                    <button 
                      onClick={() => setIsAddResourceModalOpen(true)}
                      className="premium-button premium-button-primary"
                    >
                      Add Your First Resource
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {activePage === 'photo-selection' && (
              <motion.div
                key="photo-selection"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-4xl font-light tracking-tight">Photo <span className="italic font-serif">Selection</span></h3>
                  <div className="flex gap-3 text-sm">
                    <span className="flex items-center gap-2 text-ink/40"><CheckCircle2 size={16} className="text-emerald-500" /> {selections.filter(s => s.status === 'Completed').length} Completed</span>
                    <span className="flex items-center gap-2 text-ink/40"><AlertCircle size={16} className="text-amber-500" /> {selections.filter(s => s.status !== 'Completed').length} Pending</span>
                  </div>
                </div>

                {selections.length > 0 ? (
                  <div className="premium-card overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-surface/50 border-b border-border">
                          <th className="px-8 py-5 text-[10px] uppercase tracking-widest font-bold text-ink/40">Couple / Event</th>
                          <th className="px-8 py-5 text-[10px] uppercase tracking-widest font-bold text-ink/40">Total Photos</th>
                          <th className="px-8 py-5 text-[10px] uppercase tracking-widest font-bold text-ink/40">Selected</th>
                          <th className="px-8 py-5 text-[10px] uppercase tracking-widest font-bold text-ink/40">Status</th>
                          <th className="px-8 py-5 text-[10px] uppercase tracking-widest font-bold text-ink/40 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {selections.map((selection) => (
                          <tr key={selection.id} className="hover:bg-surface/20 transition-colors group">
                            <td className="px-8 py-6">
                              <p className="font-semibold group-hover:text-accent transition-colors">{selection.couple}</p>
                              <p className="text-xs text-ink/40">Event ID: WF-{selection.eventId}024</p>
                            </td>
                            <td className="px-8 py-6 text-sm font-medium">{selection.total.toLocaleString()}</td>
                            <td className="px-8 py-6 text-sm font-medium">
                              <div className="flex items-center gap-2">
                                <span>{selection.selected} / {selection.target}</span>
                                <div className="w-24 h-1.5 bg-border rounded-full overflow-hidden">
                                  <div 
                                    className="h-full bg-accent transition-all duration-1000" 
                                    style={{ width: `${(selection.selected / selection.target) * 100}%` }}
                                  ></div>
                                </div>
                              </div>
                            </td>
                            <td className="px-8 py-6">
                              <Badge status={selection.status === 'Completed' ? 'Delivered' : selection.status === 'In Progress' ? 'Selection' : 'Upcoming'} />
                            </td>
                            <td className="px-8 py-6 text-right">
                              <button 
                                onClick={() => navigateToEvent(selection.eventId)}
                                className="text-accent text-xs font-bold uppercase tracking-widest hover:underline"
                              >
                                View Portal
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="premium-card p-20 text-center space-y-6">
                    <div className="w-20 h-20 bg-surface rounded-full flex items-center justify-center mx-auto text-ink/20">
                      <ImageIcon size={40} />
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-2xl font-serif text-ink">No Selections Active</h4>
                      <p className="text-ink/40 max-w-md mx-auto">There are no active photo selection portals. Selection records are created when an event reaches the selection stage.</p>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {activePage === 'profile' && (
              <motion.div
                key="profile"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                className="max-w-4xl mx-auto space-y-16 py-10"
              >
                <div className="flex items-center justify-between">
                  <div className="space-y-2">
                    <h3 className="text-4xl font-serif font-bold text-ink tracking-tight">Account <span className="italic text-accent">Settings</span></h3>
                    <p className="text-ink/40 text-sm font-medium tracking-wide uppercase">Manage your executive profile and preferences</p>
                  </div>
                  {!isEditingProfile ? (
                    <button 
                      onClick={() => setIsEditingProfile(true)}
                      className="premium-button premium-button-primary flex items-center gap-3"
                    >
                      <Scissors size={14} className="rotate-90" />
                      Edit Profile
                    </button>
                  ) : (
                    <div className="flex gap-4">
                      <button 
                        onClick={handleProfileCancel}
                        className="premium-button premium-button-outline"
                      >
                        Cancel
                      </button>
                      <button 
                        onClick={handleProfileSave}
                        className="premium-button premium-button-primary"
                      >
                        Save Changes
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-12 gap-12">
                  {/* Avatar Section */}
                  <div className="col-span-12 lg:col-span-4">
                    <div className="premium-card p-10 flex flex-col items-center text-center space-y-8 bg-white border-[#D8D1C9]">
                      <div className="relative group">
                        <div className="w-40 h-40 rounded-full border-2 border-accent/20 p-1.5 bg-surface/30 shadow-inner overflow-hidden">
                          <img 
                            src={isEditingProfile ? tempProfile.avatar : userProfile.avatar} 
                            alt="Profile" 
                            className="w-full h-full object-cover rounded-full grayscale-[0.2] group-hover:grayscale-0 transition-all duration-700" 
                          />
                        </div>
                        {isEditingProfile && (
                          <label className="absolute inset-0 flex items-center justify-center bg-ink/60 rounded-full cursor-pointer opacity-0 group-hover:opacity-100 transition-all duration-500 backdrop-blur-sm">
                            <Camera size={24} className="text-white" />
                            <input type="file" className="hidden" onChange={handleAvatarChange} accept="image/*" />
                          </label>
                        )}
                      </div>
                      <div>
                        <h4 className="text-2xl font-serif font-bold text-ink">{userProfile.fullName}</h4>
                        <p className="text-[10px] uppercase tracking-[0.4em] text-accent font-bold mt-2">{userProfile.role}</p>
                      </div>
                      <div className="w-full h-px bg-border/40"></div>
                      <div className="w-full grid grid-cols-2 gap-4">
                        <div className="text-center">
                          <p className="text-[8px] uppercase tracking-widest text-ink/30 font-bold mb-1">Status</p>
                          <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">Active</p>
                        </div>
                        <div className="text-center">
                          <p className="text-[8px] uppercase tracking-widest text-ink/30 font-bold mb-1">Access</p>
                          <p className="text-[10px] font-bold text-ink uppercase tracking-widest">Root</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Details Section */}
                  <div className="col-span-12 lg:col-span-8">
                    <div className="premium-card p-12 space-y-12 bg-white border-[#D8D1C9]">
                      <div className="grid grid-cols-2 gap-10">
                        <div className="space-y-4">
                          <label className="text-[9px] font-bold uppercase tracking-[0.3em] text-ink/40 ml-1">Full Name</label>
                          {isEditingProfile ? (
                            <input 
                              type="text" 
                              value={tempProfile.fullName}
                              onChange={(e) => setTempProfile({...tempProfile, fullName: e.target.value})}
                              className="w-full px-4 py-4 bg-surface/30 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            />
                          ) : (
                            <p className="text-lg font-medium text-ink px-1">{userProfile.fullName}</p>
                          )}
                        </div>
                        <div className="space-y-4">
                          <label className="text-[9px] font-bold uppercase tracking-[0.3em] text-ink/40 ml-1">Position / Role</label>
                          {isEditingProfile ? (
                            <input 
                              type="text" 
                              value={tempProfile.role}
                              onChange={(e) => setTempProfile({...tempProfile, role: e.target.value})}
                              className="w-full px-4 py-4 bg-surface/30 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            />
                          ) : (
                            <p className="text-lg font-medium text-ink px-1">{userProfile.role}</p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-10">
                        <div className="space-y-4">
                          <label className="text-[9px] font-bold uppercase tracking-[0.3em] text-ink/40 ml-1">Email Address</label>
                          {isEditingProfile ? (
                            <input 
                              type="email" 
                              value={tempProfile.email}
                              onChange={(e) => setTempProfile({...tempProfile, email: e.target.value})}
                              className="w-full px-4 py-4 bg-surface/30 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            />
                          ) : (
                            <p className="text-lg font-medium text-ink px-1">{userProfile.email}</p>
                          )}
                        </div>
                        <div className="space-y-4">
                          <label className="text-[9px] font-bold uppercase tracking-[0.3em] text-ink/40 ml-1">Phone Number</label>
                          {isEditingProfile ? (
                            <input 
                              type="text" 
                              value={tempProfile.phone}
                              onChange={(e) => setTempProfile({...tempProfile, phone: e.target.value})}
                              className="w-full px-4 py-4 bg-surface/30 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            />
                          ) : (
                            <p className="text-lg font-medium text-ink px-1">{userProfile.phone}</p>
                          )}
                        </div>
                      </div>

                      <div className="pt-8 border-t border-border/40">
                        <div className="flex items-center gap-4 text-ink/30">
                          <AlertCircle size={16} />
                          <p className="text-[10px] font-bold uppercase tracking-widest">Security: Two-Factor Authentication is Enabled</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Add Event Modal */}
          <AnimatePresence>
            {isAssigningEditor && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setIsAssigningEditor(false)}
                  className="absolute inset-0 bg-ink/40 backdrop-blur-md"
                />
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 20 }}
                  className="relative w-full max-w-md bg-white rounded-[2rem] shadow-2xl overflow-hidden"
                >
                  <div className="p-10">
                    <div className="flex items-center justify-between mb-8">
                      <div>
                        <h3 className="text-2xl font-serif font-bold text-ink">Assign <span className="italic text-accent">Editor</span></h3>
                        <p className="text-[9px] uppercase tracking-[0.3em] text-ink/30 font-bold mt-2">Update post-production lead</p>
                      </div>
                      <button 
                        onClick={() => setIsAssigningEditor(false)}
                        className="w-8 h-8 rounded-full bg-surface flex items-center justify-center text-ink/40 hover:text-accent transition-colors"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    <div className="space-y-6">
                      <div className="space-y-2">
                        <label className="text-[9px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Editor Name</label>
                        <input 
                          type="text" 
                          value={newEditorName}
                          onChange={(e) => setNewEditorName(e.target.value)}
                          className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                          placeholder="Enter editor name..."
                        />
                      </div>

                      <div className="flex gap-4">
                        <button 
                          onClick={() => setIsAssigningEditor(false)}
                          className="flex-1 py-4 rounded-full border border-border text-ink font-bold text-[9px] uppercase tracking-[0.2em] hover:bg-surface transition-all"
                        >
                          Cancel
                        </button>
                        <button 
                          onClick={handleAssignEditor}
                          className="flex-1 py-4 rounded-full bg-ink text-white font-bold text-[9px] uppercase tracking-[0.2em] hover:bg-accent transition-all shadow-lg shadow-ink/10"
                        >
                          Save Assignment
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>
            )}

            {isAddEventModalOpen && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setIsAddEventModalOpen(false)}
                  className="absolute inset-0 bg-ink/60 backdrop-blur-sm"
                />
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 20 }}
                  className="relative w-full max-w-2xl bg-white rounded-[2rem] shadow-2xl overflow-hidden"
                >
                  <div className="p-10 md:p-12">
                    <div className="flex items-center justify-between mb-10">
                      <div>
                        <h3 className="text-3xl font-serif font-medium text-ink">Create <span className="italic text-accent">New Event</span></h3>
                        <p className="text-ink/40 text-xs font-bold uppercase tracking-widest mt-2">Enter wedding details to initialize record</p>
                      </div>
                      <button 
                        onClick={() => setIsAddEventModalOpen(false)}
                        className="w-10 h-10 rounded-full bg-surface flex items-center justify-center text-ink/40 hover:text-ink transition-colors"
                      >
                        <X size={20} />
                      </button>
                    </div>

                    <form onSubmit={handleAddEvent} className="space-y-8">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-3">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Couple Name (e.g. Sarah & Michael)</label>
                          <input 
                            type="text" 
                            required
                            value={newEventForm.couple}
                            onChange={(e) => setNewEventForm({...newEventForm, couple: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            placeholder="Sarah & Michael"
                          />
                        </div>
                        <div className="space-y-3">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Wedding Date</label>
                          <input 
                            type="date" 
                            required
                            value={newEventForm.date}
                            onChange={(e) => setNewEventForm({...newEventForm, date: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-3">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Bride Name</label>
                          <input 
                            type="text" 
                            required
                            value={newEventForm.bride}
                            onChange={(e) => setNewEventForm({...newEventForm, bride: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            placeholder="Sarah Jenkins"
                          />
                        </div>
                        <div className="space-y-3">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Groom Name</label>
                          <input 
                            type="text" 
                            required
                            value={newEventForm.groom}
                            onChange={(e) => setNewEventForm({...newEventForm, groom: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            placeholder="Michael Thompson"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-3">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Venue</label>
                          <input 
                            type="text" 
                            required
                            value={newEventForm.venue}
                            onChange={(e) => setNewEventForm({...newEventForm, venue: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            placeholder="The Grand Manor"
                          />
                        </div>
                        <div className="space-y-3">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">City</label>
                          <input 
                            type="text" 
                            required
                            value={newEventForm.city}
                            onChange={(e) => setNewEventForm({...newEventForm, city: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            placeholder="London"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-3">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Client Email</label>
                          <input 
                            type="email" 
                            value={newEventForm.clientEmail}
                            onChange={(e) => setNewEventForm({...newEventForm, clientEmail: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            placeholder="s.jenkins@example.com"
                          />
                        </div>
                        <div className="space-y-3">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Client Phone</label>
                          <input 
                            type="tel" 
                            value={newEventForm.clientPhone}
                            onChange={(e) => setNewEventForm({...newEventForm, clientPhone: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            placeholder="+44 20 7946 0000"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-3">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Drive Link</label>
                          <input 
                            type="url" 
                            value={newEventForm.driveLink}
                            onChange={(e) => setNewEventForm({...newEventForm, driveLink: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            placeholder="https://drive.google.com/..."
                          />
                        </div>
                        <div className="space-y-3">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Selection Link</label>
                          <input 
                            type="url" 
                            value={newEventForm.selectionLink}
                            onChange={(e) => setNewEventForm({...newEventForm, selectionLink: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            placeholder="https://wedflow.app/select/..."
                          />
                        </div>
                      </div>

                      <div className="space-y-3">
                        <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Current Status</label>
                        <select 
                          value={newEventForm.status}
                          onChange={(e) => setNewEventForm({...newEventForm, status: e.target.value as Event['status']})}
                          className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium appearance-none"
                        >
                          <option value="Upcoming">Upcoming</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Selection">Selection</option>
                          <option value="Editing">Editing</option>
                          <option value="Delivered">Delivered</option>
                        </select>
                      </div>

                      <div className="pt-6 flex gap-4">
                        <button 
                          type="button"
                          onClick={() => setIsAddEventModalOpen(false)}
                          className="flex-1 py-5 rounded-full border border-border text-ink font-bold text-[10px] uppercase tracking-[0.2em] hover:bg-surface transition-all"
                        >
                          Cancel
                        </button>
                        <button 
                          type="submit"
                          className="flex-1 py-5 rounded-full bg-ink text-white font-bold text-[10px] uppercase tracking-[0.2em] hover:bg-accent transition-all shadow-lg shadow-ink/10"
                        >
                          Create Event
                        </button>
                      </div>
                    </form>
                  </div>
                </motion.div>
              </div>
            )}

            {isAddResourceModalOpen && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setIsAddResourceModalOpen(false)}
                  className="absolute inset-0 bg-ink/40 backdrop-blur-md"
                />
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 20 }}
                  className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden"
                >
                  <div className="p-12 md:p-16">
                    <div className="flex items-center justify-between mb-12">
                      <div>
                        <h3 className="text-3xl font-serif font-bold text-ink">New <span className="italic text-accent">Resource</span></h3>
                        <p className="text-[10px] uppercase tracking-[0.3em] text-ink/30 font-bold mt-2">Add a creative professional to the team</p>
                      </div>
                      <button 
                        onClick={() => setIsAddResourceModalOpen(false)}
                        className="w-10 h-10 rounded-full bg-surface flex items-center justify-center text-ink/40 hover:text-accent transition-colors"
                      >
                        <X size={20} />
                      </button>
                    </div>

                    <form onSubmit={handleAddResource} className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Full Name</label>
                          <input 
                            type="text" 
                            required
                            value={newResourceForm.name}
                            onChange={(e) => setNewResourceForm({...newResourceForm, name: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            placeholder="James Harrison"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Category / Role</label>
                          <select 
                            value={newResourceForm.role}
                            onChange={(e) => setNewResourceForm({...newResourceForm, role: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium appearance-none"
                          >
                            <option value="Photographer">Photographer</option>
                            <option value="Videographer">Videographer</option>
                            <option value="Editor">Editor</option>
                            <option value="Designer">Designer</option>
                            <option value="Drone">Drone Operator</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">City / Location</label>
                          <input 
                            type="text" 
                            required
                            value={newResourceForm.city}
                            onChange={(e) => setNewResourceForm({...newResourceForm, city: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            placeholder="London, UK"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Phone Number</label>
                          <input 
                            type="tel" 
                            required
                            value={newResourceForm.phone}
                            onChange={(e) => setNewResourceForm({...newResourceForm, phone: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium"
                            placeholder="+44 20 7946 0000"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Availability</label>
                          <select 
                            value={newResourceForm.availability}
                            onChange={(e) => setNewResourceForm({...newResourceForm, availability: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium appearance-none"
                          >
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Turnaround Speed</label>
                          <select 
                            value={newResourceForm.speed}
                            onChange={(e) => setNewResourceForm({...newResourceForm, speed: e.target.value})}
                            className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium appearance-none"
                          >
                            <option value="Very Fast">Very Fast</option>
                            <option value="Fast">Fast</option>
                            <option value="Medium">Medium</option>
                            <option value="Slow">Slow</option>
                          </select>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-[0.3em] text-ink/30 ml-1">Operational Notes</label>
                        <textarea 
                          value={newResourceForm.notes}
                          onChange={(e) => setNewResourceForm({...newResourceForm, notes: e.target.value})}
                          className="w-full px-5 py-4 bg-surface/50 border border-border rounded-xl text-ink focus:outline-none focus:border-accent transition-all font-medium min-h-[100px] resize-none"
                          placeholder="Special skills, equipment, or preferences..."
                        />
                      </div>

                      <div className="pt-6 flex gap-4">
                        <button 
                          type="button"
                          onClick={() => setIsAddResourceModalOpen(false)}
                          className="flex-1 py-5 rounded-full border border-border text-ink font-bold text-[10px] uppercase tracking-[0.2em] hover:bg-surface transition-all"
                        >
                          Cancel
                        </button>
                        <button 
                          type="submit"
                          className="flex-1 py-5 rounded-full bg-ink text-white font-bold text-[10px] uppercase tracking-[0.2em] hover:bg-accent transition-all shadow-lg shadow-ink/10"
                        >
                          Add Resource
                        </button>
                      </div>
                    </form>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
