import React, { useContext, useEffect, useRef, useState } from 'react'
import { userDataContext } from '../context/UserContext'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import aiImg from "../assets/ai.gif"
import { CgMenuRight } from "react-icons/cg";
import { RxCross1 } from "react-icons/rx";
import userImg from "../assets/user.gif"
function Home() {
  const { userData, serverUrl, setUserData, getGeminiResponse } = useContext(userDataContext)
  const navigate = useNavigate()
  const [listening, setListening] = useState(false)
  const [userText, setUserText] = useState("")
  const [aiText, setAiText] = useState("")
  const [micError, setMicError] = useState("")
  const [lastHeard, setLastHeard] = useState("")
  const [voiceBlockedText, setVoiceBlockedText] = useState("")
  const isSpeakingRef = useRef(false)
  const isProcessingRef = useRef(false)
  const recognitionRef = useRef(null)
  const [ham, setHam] = useState(false)
  const isRecognizingRef = useRef(false)
  const isMountedRef = useRef(true)
  const shouldAutoRestartRef = useRef(true)
  const restartTimerRef = useRef(null)
  const speakTimerRef = useRef(null)
  const activeUtteranceRef = useRef(null)
  const userDataRef = useRef(userData)
  const synth = window.speechSynthesis

  useEffect(() => {
    userDataRef.current = userData
  }, [userData])

  const handleLogOut = async () => {
    try {
      await axios.get(`${serverUrl}/api/auth/logout`, { withCredentials: true })
      setUserData(null)
      navigate("/signin")
    } catch (error) {
      setUserData(null)
      console.log(error)
    }
  }

  const startRecognition = () => {
    if (!isMountedRef.current || !shouldAutoRestartRef.current) return
    if (!recognitionRef.current) return
    if (!isSpeakingRef.current && !isRecognizingRef.current && !isProcessingRef.current) {
      try {
        recognitionRef.current.start();
      } catch (error) {
        if (error.name !== "InvalidStateError") {
          console.error("Start error:", error);
        }
      }
    }
  }

  const scheduleRestart = (delay = 600) => {
    if (!isMountedRef.current || !shouldAutoRestartRef.current) return
    if (isSpeakingRef.current || isRecognizingRef.current || isProcessingRef.current) return
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current)
    }
    restartTimerRef.current = setTimeout(() => {
      restartTimerRef.current = null
      startRecognition()
    }, delay)
  }

  const speak = (text) => {
    if (!text || !synth) {
      isSpeakingRef.current = false
      scheduleRestart(500)
      return
    }

    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current)
      restartTimerRef.current = null
    }
    if (speakTimerRef.current) {
      clearTimeout(speakTimerRef.current)
      speakTimerRef.current = null
    }

    if (isRecognizingRef.current) {
      try {
        recognitionRef.current?.stop()
      } catch (err) {
        if (err?.name !== "InvalidStateError") {
          console.warn("Stop error:", err)
        }
      }
    }

    const utterence = new SpeechSynthesisUtterance(text)
    const voices = synth.getVoices()
    const hindiVoice = voices.find(v => v.lang === 'hi-IN' || v.lang.startsWith('hi-'));
    const fallbackVoice = voices.find(v => v.lang.startsWith('en'));
    if (hindiVoice) {
      utterence.voice = hindiVoice;
      utterence.lang = hindiVoice.lang;
    } else if (fallbackVoice) {
      utterence.voice = fallbackVoice;
      utterence.lang = fallbackVoice.lang;
    } else {
      utterence.lang = 'en-US';
    }

    const finishSpeaking = (clearText = true) => {
      activeUtteranceRef.current = null
      if (clearText) {
        setAiText("");
      }
      isSpeakingRef.current = false;
      scheduleRestart(600);
    }

    utterence.onend = () => {
      setVoiceBlockedText("")
      finishSpeaking(true)
    }
    utterence.onerror = (e) => {
      console.warn("Speech synthesis error:", e.error)
      if (e.error === "not-allowed") {
        setVoiceBlockedText(text)
      }
      finishSpeaking(false)
    }

    isSpeakingRef.current = true
    activeUtteranceRef.current = utterence

    const doSpeak = () => {
      if (!isMountedRef.current) return
      synth.speak(utterence);
    }

    // Delay slightly after cancel() to avoid Chrome dropping the next utterance
    if (synth.speaking || synth.pending) {
      synth.cancel();
      speakTimerRef.current = setTimeout(doSpeak, 60)
    } else {
      doSpeak()
    }
  }

  const handleCommand = (data) => {
    if (!data) return
    const { type, userInput, response } = data
    if (response) {
      speak(response);
    } else {
      scheduleRestart(500)
    }

    if (type === 'google-search' && userInput) {
      const query = encodeURIComponent(userInput);
      window.open(`https://www.google.com/search?q=${query}`, '_blank');
    }
    if (type === 'calculator-open') {

      window.open(`https://www.google.com/search?q=calculator`, '_blank');
    }
    if (type === "instagram-open") {
      window.open(`https://www.instagram.com/`, '_blank');
    }
    if (type === "facebook-open") {
      window.open(`https://www.facebook.com/`, '_blank');
    }
    if (type === "weather-show") {
      window.open(`https://www.google.com/search?q=weather`, '_blank');
    }

    if ((type === 'youtube-search' || type === 'youtube-play') && userInput) {
      const query = encodeURIComponent(userInput);
      window.open(`https://www.youtube.com/results?search_query=${query}`, '_blank');
    }

  }

  useEffect(() => {
    isMountedRef.current = true
    shouldAutoRestartRef.current = true
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMicError("Speech recognition is not supported in this browser. Please use Chrome or Edge.")
      return
    }

    const recognition = new SpeechRecognition();

    recognition.continuous = true;
    recognition.lang = 'en-US';
    recognition.interimResults = false;

    recognitionRef.current = recognition;

    // Start recognition after 1 second delay only if component still mounted
    const startTimeout = setTimeout(() => {
      startRecognition()
    }, 1000);

    recognition.onstart = () => {
      isRecognizingRef.current = true;
      setListening(true);
      setMicError("");
    };

    recognition.onend = () => {
      isRecognizingRef.current = false;
      setListening(false);
      scheduleRestart(500);
    };

    recognition.onerror = (event) => {
      isRecognizingRef.current = false;
      setListening(false);

      if (event.error === "no-speech" || event.error === "aborted") {
        return;
      }

      console.warn("Recognition error:", event.error);

      if (event.error === "not-allowed" || event.error === "service-not-allowed" || event.error === "audio-capture") {
        shouldAutoRestartRef.current = false;
        setMicError(
          event.error === "audio-capture"
            ? "No microphone detected. Check your microphone and click Retry Mic."
            : "Microphone access blocked. Allow microphone permission and click Retry Mic."
        );
        return;
      }

      scheduleRestart(1200);
    };

    recognition.onresult = async (e) => {
      const transcript = e.results[e.results.length - 1][0].transcript.trim();
      const assistantName = userDataRef.current?.assistantName?.trim();
      console.log("Heard:", transcript);
      if (!assistantName) return;

      if (transcript.toLowerCase().includes(assistantName.toLowerCase())) {
        setLastHeard("");
        setVoiceBlockedText("");
        isProcessingRef.current = true;
        if (restartTimerRef.current) {
          clearTimeout(restartTimerRef.current);
          restartTimerRef.current = null;
        }
        setAiText("");
        setUserText(transcript);
        try {
          recognition.stop();
        } catch (err) {
          if (err?.name !== "InvalidStateError") {
            console.warn("Stop error:", err);
          }
        }
        isRecognizingRef.current = false;
        setListening(false);

        try {
          const data = await getGeminiResponse(transcript);
          if (data && data.response) {
            setAiText(data.response);
            handleCommand(data);
          } else {
            const fallback = "Sorry, I didn't understand that.";
            setAiText(fallback);
            speak(fallback);
          }
        } catch (error) {
          console.error("Failed to get assistant response:", error);
          const errMsg = error?.response?.data?.response || "Sorry, I couldn't reach the assistant right now.";
          setAiText(errMsg);
          speak(errMsg);
        } finally {
          isProcessingRef.current = false;
          setUserText("");
          if (!isSpeakingRef.current) {
            scheduleRestart(600);
          }
        }
      } else {
        setLastHeard(transcript);
      }
    };

    if (synth && userDataRef.current?.name) {
      const greeting = new SpeechSynthesisUtterance(`Hello ${userDataRef.current.name}, what can I help you with?`);
      const voices = synth.getVoices();
      const fallbackVoice = voices.find(v => v.lang.startsWith('en'));
      if (fallbackVoice) {
        greeting.voice = fallbackVoice;
        greeting.lang = fallbackVoice.lang;
      } else {
        greeting.lang = 'en-US';
      }
      greeting.onerror = (err) => {
        if (err?.error !== "not-allowed") {
          console.warn("Greeting speech error:", err?.error);
        }
      };
      synth.speak(greeting);
    }

    return () => {
      isMountedRef.current = false;
      shouldAutoRestartRef.current = false;
      clearTimeout(startTimeout);
      if (restartTimerRef.current) {
        clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }
      if (speakTimerRef.current) {
        clearTimeout(speakTimerRef.current);
        speakTimerRef.current = null;
      }
      try {
        recognition.stop();
      } catch (err) {
        if (err?.name !== "InvalidStateError") {
          console.warn("Cleanup stop error:", err);
        }
      }
      synth?.cancel();
      setListening(false);
      isRecognizingRef.current = false;
      isSpeakingRef.current = false;
      isProcessingRef.current = false;
    };
  }, []);




  return (
    <div className='w-full h-[120vh] bg-gradient-to-t from-[black] to-[#02023d] flex justify-center items-center flex-col gap-[15px] overflow-hidden'>
      <CgMenuRight className='lg:hidden text-white absolute top-[20px] right-[20px] w-[25px] h-[25px]' onClick={() => setHam(true)} />
      <div className={`absolute lg:hidden top-0 w-full h-full bg-[#00000053] backdrop-blur-lg p-[20px] flex flex-col gap-[20px] items-start ${ham ? "translate-x-0" : "translate-x-full"} transition-transform`}>
        <RxCross1 className=' text-white absolute top-[20px] right-[20px] w-[25px] h-[25px]' onClick={() => setHam(false)} />
        <button className='min-w-[150px] h-[60px]  text-black font-semibold   bg-white rounded-full cursor-pointer text-[19px] ' onClick={handleLogOut}>Log Out</button>
        <button className='min-w-[150px] h-[60px]  text-black font-semibold  bg-white  rounded-full cursor-pointer text-[19px] px-[20px] py-[10px] ' onClick={() => navigate("/customize")}>Customize your Assistant</button>

        <div className='w-full h-[2px] bg-gray-400'></div>
        <h1 className='text-white font-semibold text-[19px]'>History</h1>

        <div className='w-full h-[400px] gap-[20px] overflow-y-auto flex flex-col truncate'>
          {userData?.history?.map((his, index) => (
            <div key={index} className='text-gray-200 text-[18px] w-full h-[30px]  '>{his}</div>
          ))}

        </div>

      </div>
      <button className='min-w-[150px] h-[60px] mt-[30px] text-black font-semibold absolute hidden lg:block top-[20px] right-[20px]  bg-white rounded-full cursor-pointer text-[19px] ' onClick={handleLogOut}>Log Out</button>
      <button className='min-w-[150px] h-[60px] mt-[30px] text-black font-semibold  bg-white absolute top-[100px] right-[20px] rounded-full cursor-pointer text-[19px] px-[20px] py-[10px] hidden lg:block ' onClick={() => navigate("/customize")}>Customize your Assistant</button>
      <div className='w-[300px] h-[400px] flex justify-center items-center overflow-hidden rounded-4xl shadow-lg'>
        <img src={userData?.assistantImage} alt="" className='h-full object-cover rounded-lg' />
      </div>
      <h1 className='text-white text-[18px] font-semibold'>I'm {userData?.assistantName}</h1>
      <p className='text-gray-300 text-[14px] text-center px-4'>
        {micError
          ? micError
          : listening
            ? `Listening... Say "${userData?.assistantName}" followed by your question.`
            : "Microphone paused"}
      </p>
      {lastHeard && (
        <p className='text-yellow-300 text-[13px] text-center px-4'>
          Heard &ldquo;{lastHeard}&rdquo; &mdash; start with &ldquo;{userData?.assistantName}&rdquo; so I reply.
        </p>
      )}
      {voiceBlockedText && (
        <button
          className='px-[20px] py-[8px] text-black font-semibold bg-white rounded-full cursor-pointer text-[10px]'
          onClick={() => {
            const textToSpeak = voiceBlockedText
            setVoiceBlockedText("")
            speak(textToSpeak)
          }}
        >
          Tap to Hear Reply
        </button>
      )}
      {micError && (
        <button
          className='px-[20px] py-[8px] text-black font-semibold bg-white rounded-full cursor-pointer text-[15px]'
          onClick={() => {
            shouldAutoRestartRef.current = true
            setMicError("")
            startRecognition()
          }}
        >
          Retry Mic
        </button>
      )}
      {!aiText && <img src={userImg} alt="" className='w-[200px]' />}
      {aiText && <img src={aiImg} alt="" className='w-[200px]' />}

      <h1 className='text-white text-[18px] font-semibold text-wrap text-center px-4'>{userText ? userText : aiText ? aiText : null}</h1>

    </div>
  )
}

export default Home