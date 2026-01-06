
import React, { useState, useEffect, useRef } from 'react';
import { AppState, Roadmap, Lesson, Module, QuizItem, Resource, ChatMessage, MindMapNode as MindMapNodeType } from './types';
import { 
  generateRoadmap, 
  generateLessonContent, 
  generateAudioLesson, 
  generateLessonVisual,
  generateShareVisual,
  formatVoiceNotes, 
  connectLiveSeminar,
  createAcademyChat,
  decodeAudio,
  decodeAudioBase64,
  encodeAudio
} from './services/geminiService';
import Button from './components/Button';
import AudioPlayer from './components/AudioPlayer';

const InstitutionBadge: React.FC<{ name: string; location: string }> = ({ name, location }) => (
  <div className="flex flex-col p-6 bg-white border border-slate-200 rounded-[24px] hover:border-indigo-600 hover:shadow-2xl hover:shadow-indigo-600/10 transition-all duration-300 group shrink-0 w-full sm:w-auto">
    <div className="flex items-center gap-2 mb-3">
      <div className="w-1.5 h-1.5 rounded-full bg-indigo-500"></div>
      <span className="text-[9px] font-black text-indigo-600 uppercase tracking-[0.2em] group-hover:translate-x-1 transition-transform">Archival Source</span>
    </div>
    <span className="text-base font-black text-slate-900 leading-tight tracking-tight">{name}</span>
    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter mt-1">{location}</span>
  </div>
);

const MindMapNode: React.FC<{ node: MindMapNodeType; level?: number }> = ({ node, level = 0 }) => {
  const [isOpen, setIsOpen] = useState(level < 2);
  const hasChildren = node.children && node.children.length > 0;

  return (
    <div className={`flex flex-col items-center ${level === 0 ? 'w-full' : 'w-auto'}`}>
      <div 
        onClick={() => setIsOpen(!isOpen)}
        className={`relative z-10 px-8 py-5 rounded-[24px] border-2 transition-all duration-300 cursor-pointer shadow-xl min-w-[200px] max-w-[300px] text-center
          ${level === 0 ? 'bg-indigo-600 border-indigo-700 text-white scale-110 shadow-indigo-600/20' : 'bg-white border-slate-200 text-slate-900 hover:border-indigo-600 shadow-slate-200/50'}
          ${isOpen && hasChildren ? 'mb-12' : ''}`}
      >
        <span className={`block font-black uppercase tracking-[0.2em] mb-1 ${level === 0 ? 'text-[9px]' : 'text-[8px]'}`}>
          {node.label}
        </span>
        <p className={`text-[12px] font-medium leading-relaxed ${level === 0 ? 'text-indigo-100' : 'text-slate-500'}`}>
          {node.description}
        </p>
        {hasChildren && (
          <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-white border-2 border-slate-100 flex items-center justify-center text-slate-400 shadow-lg group hover:border-indigo-600 transition-colors">
            <svg className={`w-5 h-5 transition-transform duration-300 ${isOpen ? 'rotate-180 text-indigo-600' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" /></svg>
          </div>
        )}
      </div>

      {isOpen && hasChildren && (
        <div className="relative flex justify-center gap-12 px-8">
          <div className="absolute top-[-48px] left-1/2 -translate-x-1/2 w-[2px] h-12 bg-slate-200"></div>
          {node.children!.map((child, idx) => (
            <div key={idx} className="relative pt-12">
              {node.children!.length > 1 && (
                <div className={`absolute top-0 h-[2px] bg-slate-200 
                  ${idx === 0 ? 'left-1/2 right-0' : idx === node.children!.length - 1 ? 'left-0 right-1/2' : 'left-0 right-0'}`}
                ></div>
              )}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[2px] h-12 bg-slate-200"></div>
              <MindMapNode node={child} level={level + 1} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const CitationTooltip: React.FC<{ institution: string; title: string; url: string }> = ({ institution, title, url }) => {
  return (
    <span className="relative group inline-block mx-0.5">
      <span className="text-indigo-600 font-black cursor-help border-b-2 border-indigo-600/30 bg-indigo-50 px-2 py-0.5 rounded-lg transition-all hover:bg-indigo-100 hover:text-indigo-700">
        <span className="text-[10px] tracking-widest uppercase">{institution.split(' ')[0]}</span>
      </span>
      <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-4 w-80 p-6 glass-dark text-white rounded-[32px] opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all pointer-events-none group-hover:pointer-events-auto z-[500] shadow-2xl translate-y-2 group-hover:translate-y-0 origin-bottom">
        <div className="flex items-center gap-3 mb-4">
           <div className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse"></div>
           <span className="block font-black uppercase text-indigo-400 tracking-[0.25em] text-[8px]">Academic Verification</span>
        </div>
        <div className="space-y-3">
          <span className="block font-black text-sm uppercase text-white tracking-tight leading-tight">{institution}</span>
          <span className="block font-medium text-[12px] leading-relaxed text-slate-300 italic">"{title}"</span>
        </div>
        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 glass-dark rotate-45 border-r border-b border-white/10"></div>
      </span>
    </span>
  );
};

const ContentRenderer: React.FC<{ content: string; className?: string }> = ({ content, className = "" }) => {
  const parts = content.split(/(\[\[Cite:.*?\|.*?\|.*?\]\])/g);
  return (
    <div className={`whitespace-pre-wrap leading-[1.8] font-medium text-slate-700 academic-content ${className}`}>
      {parts.map((part, i) => {
        if (part.startsWith('[[Cite:')) {
          const match = part.match(/\[\[Cite:\s*(.*?)\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\]\]/);
          if (match) {
            return <CitationTooltip key={i} institution={match[1]} title={match[2]} url={match[3]} />;
          }
        }
        return part;
      })}
    </div>
  );
};

const VoiceToNotes: React.FC<{ onResult: (notes: string) => void; language: string; className?: string }> = ({ onResult, language, className }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.lang = language.toLowerCase().includes('hindi') ? 'hi-IN' : 'en-US';
      recognitionRef.current.onresult = async (event: any) => {
        const transcript = event.results[0][0].transcript;
        setIsProcessing(true);
        try {
          const eliteNotes = await formatVoiceNotes(transcript, language);
          onResult(eliteNotes);
        } catch (e) {
          console.error(e);
        } finally {
          setIsProcessing(false);
          setIsRecording(false);
        }
      };
      recognitionRef.current.onend = () => setIsRecording(false);
    }
  }, [language, onResult]);

  const toggleRecording = () => {
    if (isRecording) recognitionRef.current?.stop();
    else { recognitionRef.current?.start(); setIsRecording(true); }
  };

  return (
    <div className={`flex flex-col gap-3 p-5 bg-slate-50 border border-slate-200 rounded-[20px] shadow-sm ${className}`}>
      <div className="flex items-center justify-between">
        <h4 className="text-[10px] font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
          <svg className="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-20a3 3 0 013 3v8a3 3 0 01-3 33 3 0 01-3-3V5a3 3 0 013-3z" /></svg>
          Archival Voice Link
        </h4>
        {isRecording && <span className="flex h-2.5 w-2.5 rounded-full bg-rose-500 animate-ping"></span>}
      </div>
      <button 
        onClick={toggleRecording}
        disabled={isProcessing}
        className={`w-full py-3 rounded-xl border-2 transition-all duration-300 font-black text-[9px] uppercase tracking-widest flex items-center justify-center gap-2 ${isRecording ? 'bg-rose-50 border-rose-200 text-rose-600' : 'bg-white border-slate-100 text-slate-600 hover:border-indigo-600 hover:text-indigo-600'}`}
      >
        {isProcessing ? 'Synthesizing Audio...' : isRecording ? 'End Transmission' : 'Speak to Transcribe'}
      </button>
    </div>
  );
};

const QuizWrapper: React.FC<{ items: QuizItem[]; language: string }> = ({ items, language }) => {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState<Record<number, boolean>>({});
  const [results, setResults] = useState<Record<number, { correct: boolean } | null>>({});

  const evaluateAnswer = (index: number) => {
    const item = items[index];
    const userAnswer = (answers[index] || '').trim().toLowerCase();
    const correctAnswer = item.correctAnswer.trim().toLowerCase();

    let isCorrect = false;
    if (item.type === 'MULTIPLE_CHOICE') {
      isCorrect = userAnswer === correctAnswer;
    } else {
      // For fill in blanks, use a simple partial match if needed, but strict here for academic rigor
      isCorrect = userAnswer === correctAnswer;
    }

    setResults({ ...results, [index]: { correct: isCorrect } });
    setSubmitted({ ...submitted, [index]: true });
  };

  return (
    <div className="space-y-8 my-16 no-print">
      <div className="flex items-center gap-4 mb-8">
        <div className="w-2 h-8 bg-indigo-600 rounded-full"></div>
        <h3 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tighter uppercase">Knowledge Verification</h3>
      </div>
      {items.map((item, idx) => (
        <div key={idx} className={`p-8 sm:p-10 rounded-[32px] border bg-white transition-all duration-500 ${submitted[idx] ? (results[idx]?.correct ? 'border-emerald-200 shadow-emerald-100/30 shadow-2xl' : 'border-rose-200 shadow-rose-100/30 shadow-2xl') : 'border-slate-200 shadow-xl shadow-slate-200/20'}`}>
          <div className="flex items-center justify-between mb-6">
            <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full uppercase tracking-widest">Question {idx + 1}</span>
            {submitted[idx] && (
              <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full ${results[idx]?.correct ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                {results[idx]?.correct ? 'Archive Validated' : 'Synthesis Error'}
              </span>
            )}
          </div>
          
          <p className="text-lg sm:text-xl font-black text-slate-800 leading-tight mb-8">{item.question}</p>
          
          <div className="space-y-4 mb-8">
            {item.type === 'MULTIPLE_CHOICE' ? (
              <div className="grid grid-cols-1 gap-3">
                {item.options?.map((option, oIdx) => (
                  <button
                    key={oIdx}
                    disabled={submitted[idx]}
                    onClick={() => setAnswers({...answers, [idx]: option})}
                    className={`flex items-center gap-4 px-6 py-4 rounded-2xl border-2 transition-all text-left font-bold ${
                      answers[idx] === option 
                        ? (submitted[idx] ? (results[idx]?.correct ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'bg-rose-50 border-rose-500 text-rose-700') : 'bg-indigo-50 border-indigo-500 text-indigo-700')
                        : 'bg-slate-50 border-slate-100 text-slate-600 hover:border-slate-300'
                    } ${submitted[idx] && option === item.correctAnswer && !results[idx]?.correct ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : ''}`}
                  >
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${answers[idx] === option ? 'border-current' : 'border-slate-300'}`}>
                      {answers[idx] === option && <div className="w-2.5 h-2.5 rounded-full bg-current"></div>}
                    </div>
                    <span className="text-sm">{option}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                <textarea
                  disabled={submitted[idx]}
                  className={`w-full px-6 py-6 rounded-[24px] border-2 bg-slate-50 focus:bg-white outline-none min-h-[160px] text-base font-medium transition-all ${submitted[idx] ? (results[idx]?.correct ? 'border-emerald-500' : 'border-rose-500') : 'border-slate-100 focus:border-indigo-600'}`}
                  placeholder="Synthesize your academic response here..."
                  value={answers[idx] || ''}
                  onChange={(e) => setAnswers({...answers, [idx]: e.target.value})}
                />
                {!submitted[idx] && <VoiceToNotes language={language} onResult={(val) => setAnswers({...answers, [idx]: val})} className="border-none p-0 shadow-none !w-auto" />}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row justify-end items-center gap-6">
            {!submitted[idx] ? (
              <Button onClick={() => evaluateAnswer(idx)} variant="primary" className="w-full sm:w-auto px-12 py-4 rounded-[18px]">Submit for Evaluation</Button>
            ) : (
              <Button onClick={() => { setSubmitted({...submitted, [idx]: false}); setResults({...results, [idx]: null}); }} variant="outline" className="w-full sm:w-auto px-12 py-4 rounded-[18px]">Retry Analysis</Button>
            )}
          </div>

          {submitted[idx] && (
             <div className={`mt-8 p-6 rounded-[24px] animate-in slide-in-from-top-4 border-l-4 ${results[idx]?.correct ? 'bg-emerald-50 border-emerald-500 text-emerald-900' : 'bg-rose-50 border-rose-500 text-rose-900'}`}>
                <div className="flex items-center gap-2 mb-2">
                   <p className="text-[10px] font-black uppercase tracking-widest opacity-70">Archival Context</p>
                </div>
                <p className="text-sm font-bold leading-relaxed">{item.explanation}</p>
             </div>
          )}
        </div>
      ))}
    </div>
  );
};

const KnowledgeCard: React.FC<{ lesson: Lesson; subject: string; onClose: () => void }> = ({ lesson, subject, onClose }) => {
  const handleShare = async () => {
    const text = `Archival Synthesis complete: "${lesson.title}" in ${subject}.\n\nJoin the Lumina Academy for premium AI tutoring.`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Lumina Archival Knowledge',
          text: text,
          url: window.location.href,
        });
      } catch (err) {
        console.error('Share failed', err);
      }
    } else {
      navigator.clipboard.writeText(text);
      alert('Knowledge Summary copied to clipboard!');
    }
  };

  return (
    <div className="fixed inset-0 z-[400] glass-dark flex items-center justify-center p-4 sm:p-8 no-print overflow-y-auto">
      <div className="relative max-w-sm w-full animate-in zoom-in-95 duration-500">
        <button onClick={onClose} className="absolute -top-16 right-0 text-white/40 hover:text-white p-3 transition-colors bg-white/10 rounded-full">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
        
        <div className="bg-slate-900 rounded-[48px] border border-white/10 shadow-3xl overflow-hidden flex flex-col aspect-[9/16] relative">
          {lesson.shareImageUrl ? (
            <img src={lesson.shareImageUrl} className="absolute inset-0 w-full h-full object-cover opacity-50" alt="Share Visual" />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 opacity-90"></div>
          )}
          
          <div className="relative z-10 flex flex-col h-full p-10 sm:p-12 justify-between text-white">
            <header className="space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center font-black text-2xl shadow-2xl">L</div>
                <div>
                  <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-indigo-400">Archival Academy</h3>
                  <p className="text-[12px] font-black text-white/50 tracking-tight">{subject}</p>
                </div>
              </div>
              <div className="pt-12">
                <h2 className="text-4xl sm:text-5xl font-black leading-[1.05] tracking-tighter">{lesson.title}</h2>
              </div>
            </header>

            <main className="space-y-8">
              <div className="w-16 h-1.5 bg-indigo-500 rounded-full shadow-lg"></div>
              <p className="text-xl sm:text-2xl font-black leading-snug tracking-tighter text-indigo-50 italic opacity-90">
                "{lesson.shareSummary}"
              </p>
            </main>

            <footer className="pt-12 flex items-center justify-between border-t border-white/10">
              <div className="text-[10px] font-black uppercase tracking-[0.3em] text-white/30">Verified Academic Asset</div>
              <div className="flex gap-3">
                 <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse"></div>
                 <div className="w-2.5 h-2.5 rounded-full bg-violet-500 animate-pulse delay-100"></div>
              </div>
            </footer>
          </div>
        </div>

        <div className="mt-10 space-y-4 px-4">
          <Button onClick={handleShare} variant="primary" className="w-full py-5 rounded-[24px] shadow-2xl shadow-indigo-600/30">
            Export to WhatsApp
          </Button>
          <Button onClick={onClose} variant="ghost" className="w-full text-white/50 hover:text-white text-[10px]">Return to Library</Button>
        </div>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const [state, setState] = useState<AppState>(AppState.ONBOARDING);
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [currentLesson, setCurrentLesson] = useState<Lesson | null>(null);
  const [inputSubject, setInputSubject] = useState('');
  const [inputLanguage, setInputLanguage] = useState('English');
  const [loadingMsg, setLoadingMsg] = useState('Initializing Professional Syllabus...');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [cachedLessons, setCachedLessons] = useState<Record<string, Lesson>>({});
  const [showShareModal, setShowShareModal] = useState(false);
  const [lessonTab, setLessonTab] = useState<'LECTURE' | 'INFOGRAPHIC' | 'MINDMAP'>('LECTURE');

  const languages = ['English', 'French', 'Spanish', 'Hindi', 'German', 'Tamil', 'Japanese'];
  const archivalRegister = [
    { name: "The Wharton School", location: "Philadelphia (PA), US" },
    { name: "MIT Sloan School", location: "Cambridge (MA), US" },
    { name: "Stanford GSB", location: "Stanford (CA), US" },
    { name: "Oxford / Cambridge", location: "Oxford / Cambridge, UK" }
  ];

  useEffect(() => {
    const storedRoadmap = localStorage.getItem('lumina_active_roadmap');
    if (storedRoadmap) { setRoadmap(JSON.parse(storedRoadmap)); setState(AppState.ROADMAP); }
    const storedLessons = localStorage.getItem('lumina_cached_lessons');
    if (storedLessons) { setCachedLessons(JSON.parse(storedLessons)); }
  }, []);

  const handleStart = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputSubject.trim() || !isOnline) return;
    try {
      setState(AppState.GENERATING_ROADMAP);
      setLoadingMsg(`Sourcing specific archival materials...`);
      const generated = await generateRoadmap(inputSubject, '45 mins', inputLanguage);
      setRoadmap(generated); setState(AppState.ROADMAP);
    } catch (error) { setState(AppState.ONBOARDING); }
  };

  const startLesson = async (module: Module) => {
    const cached = cachedLessons[module.id];
    if (cached) { setCurrentLesson(cached); setState(AppState.LESSON); setLessonTab('LECTURE'); return; }
    try {
      setState(AppState.LOADING_LESSON);
      setLoadingMsg(`Verifying institutional references...`);
      const lessonData = await generateLessonContent(module, roadmap?.subject || '', roadmap?.language || 'English');
      try { 
        setLoadingMsg(`Rendering Infographic...`);
        const imageUrl = await generateLessonVisual(lessonData.visualPrompt); 
        lessonData.imageUrl = imageUrl; 
        
        setLoadingMsg(`Generating WhatsApp Card...`);
        const shareImageUrl = await generateShareVisual(roadmap?.subject || '', lessonData.title);
        lessonData.shareImageUrl = shareImageUrl;
      } catch (e) {
        console.error("Visual generation failed", e);
      }
      setCachedLessons(prev => ({ ...prev, [module.id]: lessonData }));
      setCurrentLesson(lessonData); setState(AppState.LESSON); setLessonTab('LECTURE');
    } catch (error) { setState(AppState.ROADMAP); }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900 flex flex-col">
      <nav className="h-20 border-b border-slate-200 glass-light sticky top-0 z-[100] px-6 sm:px-12 flex items-center justify-between no-print shrink-0">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-3 cursor-pointer group" onClick={() => setState(AppState.ONBOARDING)}>
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white font-black text-2xl shadow-xl shadow-indigo-600/20 group-hover:scale-110 transition-transform">L</div>
            <span className="font-black text-indigo-900 tracking-tighter text-xl">Lumina <span className="text-slate-400 font-medium hidden sm:inline">Academy</span></span>
          </div>
          <div className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-[0.2em] shadow-inner ${isOnline ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
            <div className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`}></div>
            {isOnline ? 'System Live' : 'Offline'}
          </div>
        </div>
        {roadmap && state !== AppState.ONBOARDING && (
          <div className="hidden md:flex items-center gap-6">
             <div className="text-right">
               <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Active Curriculum</p>
               <p className="text-[12px] font-bold text-slate-900">{roadmap.title}</p>
             </div>
             <div className="w-[1px] h-8 bg-slate-200"></div>
             <Button variant="outline" onClick={() => setState(AppState.ROADMAP)} className="px-5 py-2 min-h-0 text-[9px]">Roadmap</Button>
          </div>
        )}
      </nav>

      <main className="flex-1 flex flex-col">
        {state === AppState.ONBOARDING && (
          <div className="max-w-7xl mx-auto px-6 py-16 sm:py-32 space-y-20 w-full page-transition">
            <div className="flex flex-col lg:flex-row items-center gap-16 lg:gap-32">
              <div className="flex-1 space-y-10 text-center lg:text-left">
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 border border-indigo-100 rounded-full">
                  <span className="text-[10px] font-black uppercase tracking-[0.3em] text-indigo-600">The Future of Archival Tutoring</span>
                </div>
                <h1 className="text-5xl sm:text-7xl lg:text-8xl font-black text-slate-900 leading-[0.95] tracking-tighter">
                  Master Any <br/><span className="text-indigo-600">Archive.</span>
                </h1>
                <p className="text-xl sm:text-2xl text-slate-500 leading-relaxed font-medium max-w-2xl mx-auto lg:mx-0">
                  Precision AI tutoring synthesized from the world's premier academic institutions. Rigorous, visual, and adaptive.
                </p>
                <form onSubmit={handleStart} className="space-y-6 max-w-xl mx-auto lg:mx-0">
                  <div className="relative group">
                    <input type="text" placeholder="What subject shall we master?" className="w-full px-8 py-6 rounded-[32px] border-2 border-slate-100 outline-none text-xl font-bold shadow-2xl shadow-slate-200/50 transition-all focus:border-indigo-600 bg-white group-hover:shadow-indigo-600/5" value={inputSubject} onChange={e => setInputSubject(e.target.value)} />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 opacity-0 group-focus-within:opacity-100 transition-opacity">
                       <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-ping"></div>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-4">
                    <select className="flex-1 px-8 py-5 rounded-[24px] border-2 border-slate-100 font-black uppercase text-[10px] tracking-widest bg-white text-slate-900 cursor-pointer hover:border-indigo-600 transition-colors" value={inputLanguage} onChange={e => setInputLanguage(e.target.value)}>{languages.map(l => <option key={l}>{l}</option>)}</select>
                    <Button type="submit" disabled={!isOnline} className="flex-[1.5] py-5 text-sm rounded-[24px]">Initialize Synthesis</Button>
                  </div>
                </form>
              </div>
              <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">{archivalRegister.map((inst, i) => <InstitutionBadge key={i} name={inst.name} location={inst.location} />)}</div>
            </div>
          </div>
        )}

        {state === AppState.ROADMAP && roadmap && (
          <div className="max-w-7xl mx-auto px-6 py-12 sm:py-20 space-y-12 w-full page-transition">
             <header className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-12">
                <div className="space-y-6 flex-1">
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-black uppercase tracking-[0.4em] text-indigo-600 bg-indigo-50 px-4 py-1.5 rounded-full">Course Syllabus</span>
                  </div>
                  <h1 className="text-5xl sm:text-7xl font-black text-slate-900 tracking-tighter leading-[0.95]">{roadmap.title}</h1>
                  <p className="text-xl sm:text-2xl text-slate-500 max-w-4xl leading-relaxed font-medium">{roadmap.description}</p>
                </div>
             </header>
             <div className="bg-white border border-slate-200 rounded-[40px] overflow-hidden shadow-3xl shadow-slate-200/50">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[800px]">
                    <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">
                          <th className="px-10 py-8">Sequential Milestone</th>
                          <th className="px-10 py-8">Session Details</th>
                          <th className="px-10 py-8 text-right">Archival Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {roadmap.modules.map((m, idx) => (
                          <tr key={m.id} className="border-b border-slate-100 hover:bg-slate-50/50 transition-all group cursor-pointer" onClick={() => startLesson(m)}>
                              <td className="px-10 py-10">
                                <div className="flex items-center gap-6">
                                  <span className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center font-black text-slate-400 group-hover:bg-indigo-600 group-hover:text-white transition-all">{idx + 1}</span>
                                  <div>
                                    <p className="text-lg font-black text-slate-900 tracking-tight">{m.title}</p>
                                    <p className="text-[10px] font-black uppercase text-indigo-500 tracking-widest mt-1">{m.sessionType}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-10 py-10">
                                <p className="text-sm font-medium text-slate-500 max-w-md line-clamp-2 leading-relaxed">{m.objective}</p>
                              </td>
                              <td className="px-10 py-10 text-right">
                                <Button onClick={(e) => { e.stopPropagation(); startLesson(m); }} variant="ghost" className="h-12 px-8 rounded-2xl group-hover:bg-white group-hover:shadow-lg">Begin</Button>
                              </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
             </div>
          </div>
        )}

        {state === AppState.LESSON && currentLesson && (
          <div className="flex flex-col flex-1 overflow-hidden page-transition">
             <div className="bg-white border-b border-slate-200 px-6 sm:px-12 py-4 flex items-center justify-center gap-12 no-print shrink-0">
                {(['LECTURE', 'INFOGRAPHIC', 'MINDMAP'] as const).map(tab => (
                  <button 
                    key={tab} 
                    onClick={() => setLessonTab(tab)}
                    className={`relative text-[10px] font-black uppercase tracking-[0.3em] py-2 transition-all 
                      ${lessonTab === tab ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
                  >
                    {tab}
                    {lessonTab === tab && (
                      <div className="absolute -bottom-4 left-0 right-0 h-1.5 bg-indigo-600 rounded-full animate-in slide-in-from-bottom-2 duration-300"></div>
                    )}
                  </button>
                ))}
             </div>

             <div className="flex-1 overflow-y-auto bg-white">
                <div className="max-w-5xl mx-auto px-8 sm:px-16 py-16 sm:py-24">
                   {lessonTab === 'LECTURE' && (
                     <div className="space-y-16 animate-in fade-in slide-in-from-bottom-8 duration-700">
                        <header className="space-y-10">
                          <div className="space-y-6">
                            <span className="text-[10px] font-black uppercase tracking-[0.5em] text-indigo-500 bg-indigo-50 px-5 py-2 rounded-full">Interactive Seminar</span>
                            <h1 className="text-5xl sm:text-7xl font-black text-slate-900 leading-[0.9] tracking-tighter">{currentLesson.title}</h1>
                          </div>
                          <div className="flex flex-wrap items-center gap-6 no-print">
                            <AudioPlayer script={currentLesson.audioScript} />
                            <Button onClick={() => setShowShareModal(true)} variant="outline" className="px-10 rounded-[20px]">Export Knowledge Card</Button>
                          </div>
                        </header>
                        
                        <div className="prose prose-indigo max-w-none">
                           <ContentRenderer content={currentLesson.content} className="text-xl sm:text-2xl" />
                        </div>

                        <QuizWrapper items={currentLesson.quiz} language={roadmap?.language || 'English'} />
                     </div>
                   )}

                   {lessonTab === 'INFOGRAPHIC' && (
                     <div className="space-y-12 animate-in zoom-in duration-700 text-center max-w-6xl mx-auto">
                        <div className="space-y-4">
                          <h2 className="text-4xl font-black text-slate-900 tracking-tighter">Archival Synthesis</h2>
                          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400">Deep Visual Context Rendering</p>
                        </div>
                        {currentLesson.imageUrl ? (
                          <div className="rounded-[40px] overflow-hidden border border-slate-200 shadow-3xl p-6 bg-slate-50">
                            <img src={currentLesson.imageUrl} alt="Infographic" className="w-full aspect-video object-contain bg-white rounded-[32px] shadow-inner" />
                            <div className="mt-10 p-10 bg-white rounded-[32px] text-left border border-slate-100 shadow-sm relative overflow-hidden group">
                               <div className="absolute top-0 left-0 w-2 h-full bg-indigo-600"></div>
                               <h4 className="text-[10px] font-black uppercase tracking-widest text-indigo-600 mb-4">Structural Analysis</h4>
                               <p className="text-lg font-bold text-slate-600 leading-relaxed italic">"This visual aid maps the conceptual hierarchy of {currentLesson.title}, emphasizing the cross-institutional grounding of the active lesson."</p>
                            </div>
                          </div>
                        ) : (
                          <div className="aspect-video w-full bg-slate-100 rounded-[48px] flex flex-col items-center justify-center animate-pulse gap-6">
                            <div className="w-16 h-16 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin"></div>
                            <p className="font-black text-slate-400 uppercase tracking-widest text-[10px]">Assembling Archival Assets...</p>
                          </div>
                        )}
                     </div>
                   )}

                   {lessonTab === 'MINDMAP' && (
                     <div className="space-y-16 animate-in slide-in-from-right-12 duration-700 overflow-x-auto min-h-[700px] flex flex-col items-center">
                        <div className="text-center space-y-4 mb-16">
                          <h2 className="text-4xl font-black text-slate-900 tracking-tighter">Interactive Knowledge Map</h2>
                          <p className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.5em]">Non-Linear Concept Synthesis</p>
                        </div>
                        <div className="w-full flex justify-center py-16">
                           <MindMapNode node={currentLesson.mindMap} />
                        </div>
                        <div className="mt-16 p-8 bg-slate-50 border-2 border-slate-100 rounded-[32px] max-w-2xl text-center shadow-inner">
                           <p className="text-[11px] font-bold text-slate-400 leading-relaxed uppercase tracking-widest">
                             Exploration Note: Tap nodes to expand the underlying logic. This map represents the multi-dimensional structure of the current academic session.
                           </p>
                        </div>
                     </div>
                   )}
                </div>
             </div>
          </div>
        )}

        {(state === AppState.GENERATING_ROADMAP || state === AppState.LOADING_LESSON) && (
          <div className="flex-1 flex flex-col items-center justify-center space-y-16 px-12 page-transition">
            <div className="relative">
              <div className="w-32 h-32 border-[8px] border-slate-100 border-t-indigo-600 rounded-full animate-spin shadow-2xl"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-4 h-4 bg-indigo-600 rounded-full animate-ping"></div>
              </div>
            </div>
            <div className="space-y-4 text-center">
              <p className="text-slate-900 font-black uppercase tracking-[0.5em] text-[12px]">{loadingMsg}</p>
              <div className="flex justify-center gap-1.5">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.2}s` }}></div>
                ))}
              </div>
            </div>
          </div>
        )}

        {showShareModal && currentLesson && (
          <KnowledgeCard 
            lesson={currentLesson} 
            subject={roadmap?.subject || ''} 
            onClose={() => setShowShareModal(false)} 
          />
        )}
      </main>
      
      <footer className="bg-white border-t border-slate-200 py-16 px-12 no-print shrink-0">
         <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-12 text-[10px] text-slate-400 font-black uppercase tracking-[0.3em]">
            <div className="flex items-center gap-4">
              <div className="w-8 h-8 bg-slate-900 rounded-lg flex items-center justify-center text-white font-black text-sm">L</div>
              <span className="text-slate-900">Lumina Academy Liaison</span>
            </div>
            <p className="max-w-md leading-relaxed text-center md:text-right">Optimized for global academic synthesis. All assets verified via Google Search Grounding.</p>
         </div>
      </footer>
    </div>
  );
};

export default App;
