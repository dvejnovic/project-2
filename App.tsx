
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { BookOpen, RefreshCw, ChevronLeft, ChevronRight, Play, Volume2, Sparkles, Loader2 } from 'lucide-react';
import { Story, AppState, StoryPage } from './types';
import { generateStory, generateImage, generateSpeech, decodeBase64, decodeAudioData } from './services/gemini';

const App: React.FC = () => {
  const [state, setState] = useState<AppState>(AppState.IDLE);
  const [story, setStory] = useState<Story | null>(null);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const initAudio = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
  };

  const handleStart = async () => {
    try {
      setError(null);
      setState(AppState.GENERATING_STORY);
      setLoadingProgress(10);
      
      const newStory = await generateStory("a friendly crocodile named Snappy who lives in a colorful swamp and loves to bake cookies");
      setStory(newStory);
      setLoadingProgress(30);
      
      setState(AppState.GENERATING_IMAGES);
      const updatedPages: StoryPage[] = [];
      
      for (let i = 0; i < newStory.pages.length; i++) {
        const page = newStory.pages[i];
        const imageUrl = await generateImage(page.imagePrompt);
        updatedPages.push({ ...page, imageUrl });
        setLoadingProgress(30 + Math.floor(((i + 1) / newStory.pages.length) * 70));
      }

      setStory({ ...newStory, pages: updatedPages });
      setState(AppState.READING);
      setCurrentPageIndex(0);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Something went wrong while creating your book.");
      setState(AppState.ERROR);
    }
  };

  const handleSpeak = async () => {
    if (!story || isSpeaking) return;
    initAudio();
    
    const page = story.pages[currentPageIndex];
    setIsSpeaking(true);
    
    try {
      const audioBase64 = await generateSpeech(page.text);
      const audioData = decodeBase64(audioBase64);
      const audioBuffer = await decodeAudioData(audioData, audioContextRef.current!);
      
      if (audioSourceRef.current) {
        audioSourceRef.current.stop();
      }

      const source = audioContextRef.current!.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current!.destination);
      source.onended = () => setIsSpeaking(false);
      audioSourceRef.current = source;
      source.start();
    } catch (err) {
      console.error("Speech generation failed", err);
      setIsSpeaking(false);
    }
  };

  const goToNextPage = () => {
    if (story && currentPageIndex < story.pages.length - 1) {
      setCurrentPageIndex(prev => prev + 1);
      setIsSpeaking(false);
      if (audioSourceRef.current) audioSourceRef.current.stop();
    }
  };

  const goToPrevPage = () => {
    if (story && currentPageIndex > 0) {
      setCurrentPageIndex(prev => prev - 1);
      setIsSpeaking(false);
      if (audioSourceRef.current) audioSourceRef.current.stop();
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 md:p-8">
      {state === AppState.IDLE && (
        <div className="text-center max-w-2xl bg-white p-10 rounded-3xl shadow-xl border-4 border-green-200">
          <div className="mb-6 flex justify-center">
            <div className="bg-green-100 p-6 rounded-full">
              <BookOpen size={80} className="text-green-600" />
            </div>
          </div>
          <h1 className="text-4xl md:text-5xl font-fredoka text-green-700 mb-4">Snappy's Great Adventure</h1>
          <p className="text-xl text-gray-600 mb-8">
            Experience a magical, AI-generated story about a friendly crocodile.
            Complete with illustrations and narration!
          </p>
          <button
            onClick={handleStart}
            className="group relative inline-flex items-center justify-center px-8 py-4 font-bold text-white transition-all duration-200 bg-green-500 font-fredoka text-xl rounded-2xl hover:bg-green-600 active:scale-95 shadow-lg shadow-green-200"
          >
            <Sparkles className="mr-2" />
            Create My Book!
          </button>
        </div>
      )}

      {(state === AppState.GENERATING_STORY || state === AppState.GENERATING_IMAGES) && (
        <div className="text-center w-full max-w-md bg-white p-10 rounded-3xl shadow-xl border-4 border-blue-100">
          <Loader2 className="animate-spin mx-auto text-blue-500 mb-6" size={60} />
          <h2 className="text-2xl font-fredoka text-gray-800 mb-2">
            {state === AppState.GENERATING_STORY ? "Writing the Story..." : "Painting the Pictures..."}
          </h2>
          <div className="w-full bg-gray-200 rounded-full h-4 mb-4 mt-6 overflow-hidden">
            <div 
              className="bg-blue-500 h-4 rounded-full transition-all duration-500" 
              style={{ width: `${loadingProgress}%` }}
            ></div>
          </div>
          <p className="text-gray-500 italic">
            {state === AppState.GENERATING_STORY 
              ? "Snappy is getting his adventure ready..." 
              : "Wait until you see these colors!"}
          </p>
        </div>
      )}

      {state === AppState.READING && story && (
        <div className="w-full max-w-6xl flex flex-col items-center gap-6">
          <div className="flex justify-between w-full items-center mb-4">
            <h1 className="text-3xl font-fredoka text-green-800 hidden md:block">{story.title}</h1>
            <div className="bg-white px-4 py-2 rounded-full font-bold text-green-700 shadow-sm border border-green-100">
              Page {currentPageIndex + 1} of {story.pages.length}
            </div>
            <button 
              onClick={() => setState(AppState.IDLE)}
              className="flex items-center text-gray-500 hover:text-green-600 transition-colors font-semibold"
            >
              <RefreshCw className="mr-1" size={18} /> New Book
            </button>
          </div>

          <div className="relative w-full bg-white rounded-3xl shadow-2xl overflow-hidden border-8 border-white flex flex-col md:flex-row min-h-[500px]">
            {/* Image Section */}
            <div className="w-full md:w-1/2 relative bg-gray-50">
              {story.pages[currentPageIndex].imageUrl ? (
                <img 
                  src={story.pages[currentPageIndex].imageUrl} 
                  alt={`Page ${currentPageIndex + 1}`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gray-100">
                   <Loader2 className="animate-spin text-gray-300" size={40} />
                </div>
              )}
            </div>

            {/* Content Section */}
            <div className="w-full md:w-1/2 p-8 md:p-12 flex flex-col justify-center relative bg-[#fffdf0]">
              <div className="absolute top-0 left-0 w-1 h-full bg-gray-200 opacity-20 shadow-inner hidden md:block"></div>
              
              <p className="text-2xl md:text-3xl font-semibold text-gray-800 leading-relaxed mb-10 first-letter:text-5xl first-letter:font-fredoka first-letter:text-green-600">
                {story.pages[currentPageIndex].text}
              </p>

              <button
                onClick={handleSpeak}
                disabled={isSpeaking}
                className={`self-start p-4 rounded-full transition-all duration-200 flex items-center gap-3 ${
                  isSpeaking 
                  ? 'bg-green-100 text-green-600 scale-105' 
                  : 'bg-green-500 text-white hover:bg-green-600 hover:scale-105 active:scale-95'
                } shadow-lg`}
              >
                {isSpeaking ? (
                  <>
                    <Volume2 className="animate-pulse" />
                    <span className="font-bold">Reading Aloud...</span>
                  </>
                ) : (
                  <>
                    <Play fill="currentColor" />
                    <span className="font-bold">Read to Me</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Controls */}
          <div className="flex gap-4 items-center mt-4">
            <button
              onClick={goToPrevPage}
              disabled={currentPageIndex === 0}
              className="p-4 bg-white rounded-full shadow-lg text-green-600 disabled:opacity-30 hover:bg-green-50 transition-colors"
            >
              <ChevronLeft size={32} />
            </button>
            <div className="flex gap-2">
              {story.pages.map((_, idx) => (
                <div 
                  key={idx}
                  className={`h-3 w-3 rounded-full transition-all duration-300 ${idx === currentPageIndex ? 'bg-green-600 w-8' : 'bg-green-200'}`}
                />
              ))}
            </div>
            <button
              onClick={goToNextPage}
              disabled={currentPageIndex === story.pages.length - 1}
              className="p-4 bg-white rounded-full shadow-lg text-green-600 disabled:opacity-30 hover:bg-green-50 transition-colors"
            >
              <ChevronRight size={32} />
            </button>
          </div>
        </div>
      )}

      {state === AppState.ERROR && (
        <div className="text-center max-w-md bg-white p-10 rounded-3xl shadow-xl border-4 border-red-100">
          <div className="text-red-500 mb-4 flex justify-center">
            <RefreshCw size={50} />
          </div>
          <h2 className="text-2xl font-fredoka text-red-700 mb-4">Oh no!</h2>
          <p className="text-gray-600 mb-8">{error}</p>
          <button
            onClick={() => setState(AppState.IDLE)}
            className="bg-red-500 text-white px-8 py-3 rounded-xl font-bold hover:bg-red-600 transition-colors"
          >
            Try Again
          </button>
        </div>
      )}
    </div>
  );
};

export default App;
