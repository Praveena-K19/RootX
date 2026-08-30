/**
 * RootX Agricultural Intelligence Platform
 * Multilingual Voice Assistant & Natural Query Engine
 *
 * Provides real-time spoken audio synthesis and speech recognition across 11 Indian languages.
 * Analyzes farmer queries for irrigation requirements, pathogen stress, and waypoint dispatch.
 */

const VoiceAssistant = (() => {
  let recognition = null;
  let isListening = false;
  let synth = window.speechSynthesis || null;
  let voiceRate = 0.95;
  let voiceVolume = 1.0;
  let isVoiceMuted = false;
  let lastSpokenText = "";
  let lastTargetPlant = null;
  let audioCtx = null;

  function init() {
    setupRecognition();
    setupUI();
    refreshChips();

    // Cache speech synthesis voices when loaded by the browser
    if (synth && synth.onvoiceschanged !== undefined) {
      synth.onvoiceschanged = () => {
        synth.getVoices();
      };
    }

    // React to language selection changes
    window.addEventListener("rootx_language_changed", (e) => {
      if (recognition) {
        recognition.lang = I18n.getSpeechCode();
      }
      refreshChips();
    });
  }

  // Pure Web Audio tone generation for immediate acoustic feedback
  function playAudioChime(type = "success") {
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (type === "listen") {
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
      } else {
        // Harmonious chord: C5 -> E5 -> G5
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.08);
        osc.frequency.setValueAtTime(783.99, now + 0.16);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.28);
      }
    } catch (e) {
      // AudioContext fallback
    }
  }

  function setupRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => {
        isListening = true;
        updateUIState(true);
        playAudioChime("listen");
      };

      recognition.onresult = (event) => {
        if (event.results && event.results[0] && event.results[0][0]) {
          const transcript = event.results[0][0].transcript;
          handleQuery(transcript);
        }
      };

      recognition.onerror = (event) => {
        console.warn("Voice recognition status:", event.error);
        isListening = false;
        updateUIState(false);
      };

      recognition.onend = () => {
        isListening = false;
        updateUIState(false);
      };
    }
  }

  function startListening() {
    openVoiceModal();
    if (!recognition) return;

    try {
      recognition.lang = I18n.getSpeechCode();
      recognition.start();
    } catch (err) {
      console.warn("Speech recognition initialization note:", err);
    }
  }

  function stopListening() {
    if (recognition && isListening) {
      try {
        recognition.stop();
      } catch (e) {}
    }
    isListening = false;
    updateUIState(false);
  }

  function toggleMic() {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }

  function getValidPlants() {
    if (AppState.activeSurvey && Array.isArray(AppState.activeSurvey.plants) && AppState.activeSurvey.plants.length > 0) {
      return AppState.activeSurvey.plants;
    }
    const fallback = [];
    for (let i = 1; i <= 20; i++) {
      const isDry = (i === 19 || i === 20);
      const isRot = (i === 13);
      fallback.push({
        id: i,
        name: `Plant ${i}`,
        row: Math.floor((i - 1) / 5) + 1,
        col: ((i - 1) % 5) + 1,
        moisture: isDry ? 32 : (isRot ? 88 : 62),
        impedance: isDry ? 2450 : (isRot ? 610 : 1240),
        ec: isRot ? 2.8 : 1.2,
        gasVoc: isRot ? 92 : 14,
        temp: 24.0,
        humidity: 62,
        probeForce: 4.0,
        riskScore: isRot ? 92 : (isDry ? 84 : 12),
        status: (isRot || isDry) ? "High Risk" : "Healthy",
        diagnosis: isDry ? "Severe root desiccation & moisture deficit. Requires irrigation." : (isRot ? "Root rot anomaly." : "Nominal rhizosphere bio-impedance.")
      });
    }
    return fallback;
  }

  function handleQuery(rawQuery) {
    if (!rawQuery) return;
    const query = String(rawQuery).toLowerCase().trim();
    showTranscript(rawQuery);

    const lang = I18n.getCurrentLang();
    const plants = getValidPlants();

    // Intent Keyword Matchers
    const overwaterKeywords = [
      "athigam", "அதிகம்", "தேக்கம்", "thekkam", "overwater", "excess", "jyada", "ज्यादा",
      "flood", "ekkuva", "hecchu", "kooduthal", "khub", "vadhare", "baadha", "waterlogged"
    ];
    const isOverwaterQuery = overwaterKeywords.some(kw => query.includes(kw));

    const waterKeywords = [
      "thani", "thanni", "uthanum", "oothanum", "ஊத்தணும்", "ஊற்ற", "தண்ணி", "தண்ணீர்", "பாய்ச்ச", "theva", "தேவை", "kaanju", "varandu", "vathipochu",
      "paani", "पानी", "dena", "pilaana", "sookh", "sookha", "sinchai", "pyaasa", "sukha",
      "neellu", "నీళ్లు", "neeru", "నీరు", "poyali", "పోవాలి", "pettali", "kavali", "endina",
      "neeru", "ನೀರು", "hakabeku", "ಹಾಕಬೇಕು", "beku", "onagida",
      "vellam", "വെള്ളം", "ozhikkendathu", "ഒഴിക്കേണ്ടത്", "aavashyam", "unangiya",
      "pani", "पाणी", "dyaycha", "द्यायचे", "hava", "korada",
      "jol", "জল", "dite", "দিতে", "proyojon", "shukno",
      "paani", "પાણી", "apvu", "આપવું", "sukayelo", "sukhi",
      "paani", "ਪੰਜਾਬੀ", "ਪਾਣੀ", "dena", "ਦੇਣਾ", "chahida", "sukka",
      "pani", "ପାଣି", "deba", "ଦେବା", "shukhila", "darkar",
      "water", "irrigate", "irrigation", "thirsty", "dry", "desiccation", "drought", "moisture low", "moisture"
    ];
    const isWaterQuery = waterKeywords.some(kw => query.includes(kw));

    const riskKeywords = [
      "noy", "noi", "நோய்", "பிரச்சனை", "prachanai", "அழுகல்", "azhugal", "bad", "danger", "abayam", "அபாயம்", "பாதிப்பு",
      "bimari", "बीमारी", "kharab", "खराब", "sadhan", "सड़न", "nuksan", "khatra", "risk",
      "rogam", "రోగం", "kullu", "కుళ్లు", "pramadam", "chedu",
      "roga", "ರೋಗ", "koleyuvike", "ಕೊಳೆತ", "apaya", "koleyuva",
      "rogam", "രോഗം", "cheeyal", "ചീയൽ", "durbalam",
      "rog", "रोग", "mulkuj", "मुळकूज", "dhoka",
      "rog", "রোগ", "pocha", "পচন", "jhuki",
      "rog", "રોગ", "sadvo", "સડવો", "jokham",
      "bimari", "ਬਿਮਾਰੀ", "galan", "ਗਲਣ", "khatra",
      "roga", "ରୋଗ", "sadhibara", "ସଢ଼ିବା", "bipada",
      "risk", "disease", "rot", "root rot", "phytophthora", "pythium", "pathogen", "infection", "sick", "problem"
    ];
    const isRiskQuery = riskKeywords.some(kw => query.includes(kw));

    const plantNumberMatch = query.match(/(?:plant|chedi|செடி|पौधा|paudha|mokka|మొక్క|ಗಿಡ|gida|ചെടി|रोप|ropa|গাছ|gach|છોડ|chhod|ਪੌਦਾ|pauda|ଗଛ|gacha)\s*(\d+)/i) ||
                             query.match(/(\d+)(?:st|nd|rd|th)?\s*(?:plant|chedi|செடி|paudha|mokka|gida|gach)/i);

    const isFieldHealthQuery = query.includes("nilam") || query.includes("நிலம்") || query.includes("khet") || query.includes("खेत") ||
                               query.includes("polam") || query.includes("hola") || query.includes("paadam") || query.includes("overall") ||
                               query.includes("health") || query.includes("summary") || query.includes("status") || query.includes("eppadi") ||
                               query.includes("kaisa") || query.includes("ela") || query.includes("hegidhe") || query.includes("kemon");

    const isStartScan = query.includes("scan") && (query.includes("start") || query.includes("shuru") || query.includes("pannu") || query.includes("cheyyi") || query.includes("chalu"));
    const isStopRover = (query.includes("stop") || query.includes("niruthu") || query.includes("roko") || query.includes("aapu") || query.includes("nillisu")) && !query.includes("water");
    const isDockRover = query.includes("dock") || query.includes("home") || query.includes("thodakkam") || query.includes("ghar");

    // A. Start Scan Command
    if (isStartScan) {
      if (typeof RoverController !== "undefined" && RoverController.startAutonomousScan) {
        RoverController.startAutonomousScan(plants);
      }
      const text = lang === "ta" ? "ரூட்எக்ஸ் ரோவர் நில ஸ்கேன் தொடங்கப்பட்டது!" : (lang === "hi" ? "रूटएक्स रोवर का फील्ड स्कैन शुरू हो गया है!" : "RootX Rover autonomous field scan initiated!");
      respondAndSpeak(text, null);
      return;
    }

    // B. Stop Scan Command
    if (isStopRover) {
      if (typeof RoverController !== "undefined" && RoverController.stopScan) {
        RoverController.stopScan();
      }
      const text = lang === "ta" ? "ரோவர் இயக்கம் நிறுத்தப்பட்டது." : (lang === "hi" ? "रोवर रोक दिया गया है।" : "Rover scan paused.");
      respondAndSpeak(text, null);
      return;
    }

    // C. Return to Base Command
    if (isDockRover) {
      if (typeof RoverController !== "undefined" && RoverController.returnToDock) {
        RoverController.returnToDock();
      }
      const text = lang === "ta" ? "ரோவர் தொடக்க இடத்திற்கு திரும்புகிறது." : (lang === "hi" ? "रोवर बेस पर लौट रहा है।" : "Rover returning to base station.");
      respondAndSpeak(text, null);
      return;
    }

    // D. Overwatered Check
    if (isOverwaterQuery) {
      const overwatered = plants.filter(p => p.moisture > 78);
      const targetPlant = overwatered[0] || plants.find(p => p.id === 13) || plants[0];
      const pId = `Plant ${targetPlant.id}`;

      let text = "";
      if (lang === "ta") {
        text = `${pId}-ல் அதிக தண்ணீர் தேக்கம் உள்ளது (${targetPlant.moisture}% ஈரப்பதம்). வேர் அழுகலைத் தடுக்க சொட்டு நீர் பாசனத்தை உடனே அணைக்கவும்!`;
      } else if (lang === "hi") {
        text = `${pId} में अत्यधिक पानी का भराव है (${targetPlant.moisture}% नमी)। जड़ सड़न से बचाव के लिए सिंचाई तुरंत रोकें!`;
      } else if (lang === "te") {
        text = `${pId} వద్ద అధిక నీరు నిలిచి ఉంది (${targetPlant.moisture}% తేమ). నీటి పారుదలని వెంటనే ఆపండి!`;
      } else if (lang === "kn") {
        text = `${pId} ನಲ್ಲಿ ಹೆಚ್ಚು ನೀರು ತುಂಬಿದೆ (${targetPlant.moisture}% ತೇವಾಂಶ). ನೀರಾವರಿಯನ್ನು ತಕ್ಷಣ ನಿಲ್ಲಿಸಿ!`;
      } else if (lang === "ml") {
        text = `${pId} ൽ വെള്ളക്കെട്ടുണ്ട് (${targetPlant.moisture}% ഈർപ്പം). നനയ്ക്കുന്നത് ഉടൻ നിർത്തുക!`;
      } else {
        text = `${pId} has excess waterlogging (${targetPlant.moisture}% moisture). Halt irrigation immediately to prevent root rot!`;
      }

      respondAndSpeak(text, targetPlant);
      return;
    }

    // E. Watering Need Check
    if (isWaterQuery) {
      let dryPlants = plants.filter(p => p.moisture < 50 || p.impedance > 1800);
      let isSevereThirst = true;

      if (dryPlants.length === 0) {
        const sorted = [...plants].sort((a, b) => a.moisture - b.moisture);
        dryPlants = [sorted[0]];
        isSevereThirst = false;
      }

      const targetPlant = dryPlants[0] || plants[0];
      const pId = `Plant ${targetPlant.id}`;
      const avgMst = targetPlant.moisture || 32;

      let text = "";
      if (lang === "ta") {
        if (isSevereThirst) {
          text = `${pId}-க்கு உடனடியாக தண்ணீர் ஊற்ற வேண்டும்! மண் ஈரப்பதம் ${avgMst}% மட்டுமே உள்ளது. சொட்டு நீர் பாசனத்தை உடனே இயக்கவும்.`;
        } else {
          text = `தற்போது நிலத்தில் உள்ள பெரும்பாலான செடிகளில் ஈரப்பதம் இயல்பாக உள்ளது. ஒப்பீட்டளவில் ${pId}-ல் ஈரப்பதம் குறைவாக (${avgMst}%) உள்ளது.`;
        }
      } else if (lang === "hi") {
        if (isSevereThirst) {
          text = `${pId} को तुरंत पानी देने की आवश्यकता है! मिट्टी की नमी केवल ${avgMst}% है। कृपया ड्रिप सिंचाई चालू करें।`;
        } else {
          text = `खेत के सभी पौधों में नमी पर्याप्त है। तुलनात्मक रूप से ${pId} में नमी कम (${avgMst}%) है।`;
        }
      } else if (lang === "te") {
        text = `${pId} కి వెంటనే నీరు అవసరం! నేల తేమ ${avgMst}% మాత్రమే ఉంది. డ్రిప్ ఇరిగేషన్ ఆన్ చేయండి.`;
      } else if (lang === "kn") {
        text = `${pId} ಕ್ಕೆ ತಕ್ಷಣ ನೀರು ಹಾಕಬೇಕು! ಮಣ್ಣಿನ ತೇವಾಂಶ ${avgMst}% ಮಾತ್ರ ಇದೆ. ಹನಿ ನೀರಾವರಿ ಆನ್ ಮಾಡಿ.`;
      } else if (lang === "ml") {
        text = `${pId} ന് ഉടൻ വെള്ളം ഒഴിക്കേണ്ടതുണ്ട്! മണ്ണിലെ ഈർപ്പം ${avgMst}% മാത്രമാണ്. ഡ്രിപ്പ് ഓൺ ചെയ്യുക.`;
      } else if (lang === "mr") {
        text = `${pId} ला तातडीने पाणी देण्याची गरज आहे! मातीचा ओलावा फक्त ${avgMst}% आहे. ठिबक सिंचन सुरू करा.`;
      } else if (lang === "bn") {
        text = `${pId}-এ অবিলম্বে জল দিতে হবে! মাটির আর্দ্রতা মাত্র ${avgMst}%। ড্রিপ সেচ চালু করুন।`;
      } else if (lang === "gu") {
        text = `${pId} ને તાત્કાલિક પાણી આપવાની જરૂર છે! જમીનનો ભેજ માત્ર ${avgMst}% છે. ટપક સિંચાઈ શરૂ કરો.`;
      } else if (lang === "pa") {
        text = `${pId} ਨੂੰ ਤੁਰੰਤ ਪਾਣੀ ਦੇਣ ਦੀ ਲੋੜ ਹੈ! ਮਿੱਟੀ ਦੀ ਨਮੀ ਸਿਰਫ਼ ${avgMst}% ਹੈ। ਡ੍ਰਿੱਪ ਚਾਲੂ ਕਰੋ।`;
      } else if (lang === "or") {
        text = `${pId} କୁ ତୁରନ୍ତ ପାଣି ଦେବା ଆବଶ୍ୟକ! ମାଟିର ଆର୍ଦ୍ରତା ମାତ୍ର ${avgMst}% ଅଛି। ଡ୍ରିପ୍ ଚାଲୁ କରନ୍ତୁ।`;
      } else {
        text = `${pId} requires irrigation! Current soil moisture is ${avgMst}%. Please activate drip irrigation line in this sector.`;
      }

      respondAndSpeak(text, targetPlant);
      return;
    }

    // F. Root Disease Risk Check
    if (isRiskQuery) {
      let riskPlants = plants.filter(p => p.status === "High Risk");
      if (riskPlants.length === 0) {
        riskPlants = plants.filter(p => p.status === "Watch");
      }
      const targetPlant = riskPlants[0] || plants.find(p => p.id === 13) || plants[0];
      const pId = `Plant ${targetPlant.id}`;

      let text = "";
      if (lang === "ta") {
        text = `${pId}-ல் அதிக வேர் அழுகல் அபாயம் கண்டறியப்பட்டுள்ளது! ஈரப்பதம் ${targetPlant.moisture}% மற்றும் மின்தடை ${targetPlant.impedance} ஓம் ஆக உள்ளது. தண்ணீர் ஊற்றுவதை உடனடியாக நிறுத்தி வேரை பரிசோதிக்கவும்.`;
      } else if (lang === "hi") {
        text = `${pId} में उच्च जड़ सड़न जोखिम पाया गया है! नमी ${targetPlant.moisture}% और जड़ प्रतिबाधा ${targetPlant.impedance} Ω है। सिंचाई तुरंत रोकें।`;
      } else if (lang === "te") {
        text = `${pId} వద్ద అధిక వేరు కుళ్లు రిస్క్ ఉంది! తేమ ${targetPlant.moisture}% మరియు ఇంపెడెన్స్ ${targetPlant.impedance} Ω. నీరు పెట్టడం ఆపండి.`;
      } else if (lang === "kn") {
        text = `${pId} ನಲ್ಲಿ ಬೇರು ಕೊಳೆಯುವ ಹೆಚ್ಚಿನ ಅಪಾಯವಿದೆ! ತೇವಾಂಶ ${targetPlant.moisture}% ಇದೆ. ನೀರು ಹಾಕುವುದನ್ನು ನಿಲ್ಲಿಸಿ.`;
      } else if (lang === "ml") {
        text = `${pId} ൽ വേരു ചീയൽ സാധ്യത കൂടുതലാണ്! ഈർപ്പം ${targetPlant.moisture}% ആണ്. വെള്ളം നനയ്ക്കുന്നത് നിർത്തുക.`;
      } else if (lang === "mr") {
        text = `${pId} मध्ये मुळकूज रोगाचा मोठा धोका आहे! पाणी देणे थांबवा.`;
      } else if (lang === "bn") {
        text = `${pId}-এ শিকড় পচনের উচ্চ ঝুঁকি রয়েছে! জল দেওয়া বন্ধ করুন।`;
      } else if (lang === "gu") {
        text = `${pId} માં મૂળ સડવાનો મોટો ભય છે! પાણી આપવાનું તરત બંધ કરો.`;
      } else if (lang === "pa") {
        text = `${pId} ਵਿੱਚ ਜੜ੍ਹ ਗਲਣ ਦਾ ਵੱਡਾ ਖ਼ਤਰਾ ਹੈ! ਪਾਣੀ ਦੇਣਾ ਤੁਰੰਤ ਬੰਦ ਕਰੋ।`;
      } else if (lang === "or") {
        text = `${pId} ରେ ଚେର ସଢ଼ିବା ବିପଦ ଅଛି! ପାଣି ବନ୍ଦ କରନ୍ତୁ।`;
      } else {
        text = `${pId} shows high root rot risk! Soil moisture is saturated at ${targetPlant.moisture}% with low bio-impedance (${targetPlant.impedance} Ω). Halt irrigation immediately.`;
      }

      respondAndSpeak(text, targetPlant);
      return;
    }

    // G. Specific Plant Number Query
    if (plantNumberMatch) {
      const pNum = parseInt(plantNumberMatch[1], 10);
      const targetPlant = plants.find(item => item.id === pNum) || plants[0];
      const statusLocal = targetPlant.status === "High Risk" ? I18n.t("highRisk") : (targetPlant.status === "Watch" ? I18n.t("needsReview") : I18n.t("healthy"));

      let text = "";
      if (lang === "ta") {
        text = `Plant ${targetPlant.id} நிலைமை: ${statusLocal}. மண் ஈரப்பதம் ${targetPlant.moisture}%, மின்தடை ${targetPlant.impedance} ஓம், அபாய விகிதம் ${targetPlant.riskScore}%.`;
      } else if (lang === "hi") {
        text = `Plant ${targetPlant.id} की स्थिति: ${statusLocal}। मिट्टी की नमी ${targetPlant.moisture}%, जड़ प्रतिबाधा ${targetPlant.impedance} Ω, जोखिम स्कोर ${targetPlant.riskScore}%।`;
      } else {
        text = `Plant ${targetPlant.id} is ${targetPlant.status}. Moisture: ${targetPlant.moisture}%, Bio-Impedance: ${targetPlant.impedance} Ω, Risk Score: ${targetPlant.riskScore}%.`;
      }

      respondAndSpeak(text, targetPlant);
      return;
    }

    // H. Overall Field Health Summary
    if (isFieldHealthQuery) {
      const survey = AppState.activeSurvey;
      const summary = survey ? survey.summary : { healthy: 14, highRisk: 2, watch: 4 };
      let text = "";
      if (lang === "ta") {
        text = `நிலத்தில் மொத்தம் 20 செடிகள் கண்காணிக்கப்படுகின்றன. ${summary.healthy || 14} செடிகள் ஆரோக்கியமாகவும், ${summary.watch || 4} செடிகள் கவனிக்கப்பட வேண்டிய நிலையிலும், ${summary.highRisk || 2} செடிகள் அதிக அபாயத்திலும் உள்ளன.`;
      } else if (lang === "hi") {
        text = `खेत में 20 पौधे हैं। ${summary.healthy || 14} पौधे स्वस्थ हैं, ${summary.watch || 4} निगरानी में हैं और ${summary.highRisk || 2} उच्च जोखिम में हैं।`;
      } else if (lang === "te") {
        text = `పొలంలో 20 మొక్కలు ఉన్నాయి. ${summary.healthy || 14} ఆరోగ్యంగా ఉన్నాయి, ${summary.highRisk || 2} అధిక రిస్క్‌లో ఉన్నాయి.`;
      } else {
        text = `Field status: 20 locations monitored. ${summary.healthy || 14} healthy, ${summary.watch || 4} watch list, and ${summary.highRisk || 2} high-risk locations.`;
      }
      respondAndSpeak(text, plants[0] || null);
      return;
    }

    // I. Default Friendly Response
    const driestPlant = [...plants].sort((a, b) => a.moisture - b.moisture)[0] || plants[0];
    let text = "";
    if (lang === "ta") {
      text = `ரூட்எக்ஸ் விவசாய உதவியாளர்: நிலத்தில் செடி ${driestPlant.id}-ல் ஈரப்பதம் ${driestPlant.moisture}% ஆக உள்ளது. எந்த செடிக்கு தண்ணீர் தேவை அல்லது நோய் உள்ளது என்று கேளுங்கள்.`;
    } else if (lang === "hi") {
      text = `रूटएक्स किसान सहायक: पौधे ${driestPlant.id} में नमी ${driestPlant.moisture}% है। आप पानी या बीमारी के बारे में पूछ सकते हैं।`;
    } else {
      text = `RootX Farmer Assistant: Plant ${driestPlant.id} currently has ${driestPlant.moisture}% soil moisture. Ask which plant needs water or has root disease.`;
    }
    respondAndSpeak(text, driestPlant);
  }

  function respondAndSpeak(text, targetPlant) {
    lastSpokenText = text;
    lastTargetPlant = targetPlant;

    showAssistantResponse(text, targetPlant);
    playAudioChime("success");

    if (synth && !isVoiceMuted) {
      try {
        synth.resume();
        synth.cancel();

        setTimeout(() => {
          try {
            const utterance = new SpeechSynthesisUtterance(text);
            const speechCode = I18n.getSpeechCode() || "en-IN";
            utterance.lang = speechCode;
            utterance.rate = voiceRate || 0.95;
            utterance.pitch = 1.0;
            utterance.volume = voiceVolume || 1.0;

            const voices = synth.getVoices ? synth.getVoices() : [];
            if (voices && voices.length > 0) {
              const shortLang = speechCode.split("-")[0].toLowerCase();
              let chosenVoice = voices.find(v => v.lang.toLowerCase() === speechCode.toLowerCase() || v.lang.replace('_', '-').toLowerCase() === speechCode.toLowerCase());
              if (!chosenVoice) {
                chosenVoice = voices.find(v => v.lang.toLowerCase().startsWith(shortLang));
              }
              if (!chosenVoice) {
                chosenVoice = voices.find(v => v.lang.includes("IN") || v.name.includes("India"));
              }
              if (chosenVoice) {
                utterance.voice = chosenVoice;
              }
            }

            const wave = document.getElementById("voice-wave-anim");
            utterance.onstart = () => {
              if (wave) wave.classList.add("active");
            };
            utterance.onend = () => {
              if (wave) wave.classList.remove("active");
            };
            utterance.onerror = () => {
              if (wave) wave.classList.remove("active");
            };

            synth.speak(utterance);

            if (synth.paused) {
              synth.resume();
            }
          } catch (innerErr) {
            console.warn("TTS dispatch status:", innerErr);
          }
        }, 80);
      } catch (err) {
        console.warn("TTS notice:", err);
      }
    }
  }

  function viewOnFieldMap(plantId) {
    closeModal();

    const plants = getValidPlants();
    const targetPlant = plants.find(item => item.id === plantId) || plants[0];
    const isWater = (targetPlant.moisture < 50 || targetPlant.impedance > 1800);
    const badgeText = isWater ? "💧 தண்ணீர் தேவை / Water Needed" : (targetPlant.status === "High Risk" ? "🚨 வேர் அழுகல் / Root Risk" : "🌱 Plant Health");
    const badgeClass = isWater ? "water-alert" : (targetPlant.status === "High Risk" ? "risk-alert" : "info-alert");

    if (AppState.currentRole === "farmer") {
      AppRouter.navigate("farmer-myfield");
    } else {
      AppRouter.navigate("officer-fields");
    }

    setTimeout(() => {
      document.querySelectorAll(".plant-box").forEach(b => {
        b.classList.remove("voice-highlighted");
        const existingBadge = b.querySelector(".voice-plant-badge");
        if (existingBadge) existingBadge.remove();
      });

      const card = document.querySelector(`.plant-box[data-id="${targetPlant.id}"]`);
      if (card) {
        card.classList.add("voice-highlighted");
        const badge = document.createElement("div");
        badge.className = `voice-plant-badge ${badgeClass}`;
        badge.textContent = badgeText;
        card.appendChild(badge);

        card.scrollIntoView({ behavior: "smooth", block: "center" });
      }

      if (typeof FieldMap !== "undefined" && FieldMap.updateRoverPosition) {
        FieldMap.updateRoverPosition(targetPlant.id, "analyzing");
      }

      if (typeof onPlantSelected === "function") {
        onPlantSelected(targetPlant);
      }
    }, 250);
  }

  function repeatLastSpeech() {
    if (lastSpokenText) {
      respondAndSpeak(lastSpokenText, lastTargetPlant);
    }
  }

  function setupUI() {
    if (!document.getElementById("voice-assistant-modal")) {
      const modal = document.createElement("div");
      modal.id = "voice-assistant-modal";
      modal.className = "voice-modal-overlay";
      modal.innerHTML = `
        <div class="voice-modal-box">
          <div class="voice-modal-header">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 1.4rem;">🎙️</span>
              <strong data-i18n="floatingMicTitle">RootX Agricultural Voice Assistant</strong>
            </div>
            <button class="close-voice-modal-btn" onclick="VoiceAssistant.closeModal()">&times;</button>
          </div>

          <div class="voice-modal-body">
            <!-- Listening Wave Animation -->
            <div class="voice-wave-container" id="voice-wave-anim">
              <div class="wave-bar"></div>
              <div class="wave-bar"></div>
              <div class="wave-bar"></div>
              <div class="wave-bar"></div>
              <div class="wave-bar"></div>
            </div>

            <div class="voice-status-text" id="voice-status-label" data-i18n="tapToSpeak">
              Tap microphone to speak or click a question below:
            </div>

            <!-- Farmer Question Bubble -->
            <div class="voice-transcript-bubble" id="voice-transcript-display" style="display: none;"></div>

            <!-- Assistant Response & Plant Preview Bubble -->
            <div class="voice-response-bubble" id="voice-response-display" style="display: none;"></div>

            <!-- Quick Suggested Query Chips -->
            <div class="voice-chips-container">
              <div style="font-size: 0.8rem; color: var(--text-secondary); font-weight: 700; margin-bottom: 8px;">
                💡 Suggested Farmer Questions (Tap to ask):
              </div>
              <div class="chips-list" id="voice-suggested-chips-list"></div>
            </div>
          </div>

          <div class="voice-modal-footer">
            <button class="btn btn-primary btn-lg" id="btn-mic-toggle" onclick="VoiceAssistant.toggleMic()">
              🎙️ Speak Now
            </button>
            <button class="btn btn-outline" onclick="VoiceAssistant.closeModal()">
              Close
            </button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    if (!document.getElementById("fab-voice-assistant")) {
      const fab = document.createElement("button");
      fab.id = "fab-voice-assistant";
      fab.className = "fab-voice-btn";
      fab.setAttribute("title", "RootX Voice Assistant");
      fab.innerHTML = `
        <span class="fab-mic-icon">🎙️</span>
        <span class="fab-pulse-ring"></span>
      `;
      fab.onclick = () => openVoiceModal();
      document.body.appendChild(fab);
    }
  }

  function refreshChips() {
    const list = document.getElementById("voice-suggested-chips-list");
    if (!list) return;

    const lang = I18n.getCurrentLang();

    const CHIPS_BY_LANG = {
      ta: [
        { text: "entha chediku thani uthanum", label: "💧 எந்த செடிக்கு தண்ணி ஊத்தணும்? (Which plant to water?)" },
        { text: "entha chedi noiyala bathikappatturuku", label: "🚨 எந்த செடிக்கு நோய் / வேர் அழுகல் அபாயம் இருக்கு?" },
        { text: "thani athigama iruka chedi", label: "⚠️ அதிக தண்ணீர் தேங்கிய செடி எது?" },
        { text: "plant 13 pathi sollu", label: "🔍 Plant 13 நிலைமை என்ன?" },
        { text: "nilam eppadi irukku", label: "🌾 மொத்த நிலம் எப்படி இருக்கு?" }
      ],
      hi: [
        { text: "kis paudhe ko paani dena hai", label: "💧 किस पौधे को पानी देना है? (Which plant to water?)" },
        { text: "kis paudhe me bimari hai", label: "🚨 किस पौधे में जड़ सड़न का खतरा है?" },
        { text: "jyada paani kahan hai", label: "⚠️ अत्यधिक पानी भराव कहाँ है?" },
        { text: "paudha 13 kaisa hai", label: "🔍 पौधा 13 की स्थिति बताएं" },
        { text: "khet kaisa hai", label: "🌾 खेत का समग्र स्वास्थ्य कैसा है?" }
      ],
      te: [
        { text: "ye mokkaku neellu poyali", label: "💧 ఏ మొక్కకు నీళ్లు పోయాలి? (Which plant to water?)" },
        { text: "ye mokkaku rogam undi", label: "🚨 ఏ మొక్కకు వేరు కుళ్లు రోగం ప్రమాదం ఉంది?" },
        { text: "mokka 13 vivaralu", label: "🔍 మొక్క 13 వివరాలు చెప్పండి" },
        { text: "polam ela undi", label: "🌾 మొత్తం పొలం పరిస్థితి ఎలా ఉంది?" }
      ],
      kn: [
        { text: "yava gidake neeru hakabeku", label: "💧 ಯಾವ ಗಿಡಕ್ಕೆ ನೀರು ಹಾಕಬೇಕು? (Which plant to water?)" },
        { text: "yava gidake roga ide", label: "🚨 ಯಾವ ಗಿಡಕ್ಕೆ ರೋಗದ ಅಪಾಯವಿದೆ?" },
        { text: "gida 13 sthiti", label: "🔍 ಗಿಡ 13 ರ ವಿವರ ತಿಳಿಸಿ" },
        { text: "hola hegidhe", label: "🌾 ಇಡೀ ಹೊಲದ ಆರೋಗ್ಯ ಹೇಗಿದೆ?" }
      ],
      ml: [
        { text: "ethu chedikkanu vellam ozhikkendathu", label: "💧 ഏത് ചെടിക്കാണ് വെള്ളം ഒഴിക്കേണ്ടത്?" },
        { text: "ethu chedikkanu asukham", label: "🚨 ഏത് ചെടിക്കാണ് വേരു രോഗ സാധ്യത?" },
        { text: "chedi 13 sthithi", label: "🔍 ചെടി 13 വിവരങ്ങൾ പറയുക" },
        { text: "paadam enganeyundu", label: "🌾 പാടത്തെ ആകെ സ്ഥിതി എങ്ങനെയുണ്ട്?" }
      ],
      mr: [
        { text: "konthya jhadala pani dyaycha", label: "💧 कोणत्या रोपाला पाणी द्यायचे आहे?" },
        { text: "konthya jhadala rog aahe", label: "🚨 कोणत्या रोपाला मुळकूज रोगाचा धोका आहे?" },
        { text: "ropa 13 chi mahiti", label: "🔍 रोप 13 बद्दल सांगा" }
      ],
      bn: [
        { text: "kon gache jol dite hobe", label: "💧 কোন গাছে জল দিতে হবে?" },
        { text: "kon gache rog ache", label: "🚨 কোন গাছে শিকড় পচন ঝুঁকি আছে?" },
        { text: "gach 13 kemon ache", label: "🔍 গাছ ১৩ সম্পর্কে বলুন" }
      ],
      gu: [
        { text: "kya chhodva ne paani apvu", label: "💧 કયા છોડને પાણી આપવું?" },
        { text: "kya chhodma rog che", label: "🚨 કયા છોડમાં મૂળ સડવાનો ભય છે?" },
        { text: "chhod 13 ni sthiti", label: "🔍 છોડ 13 વિશે જણાવો" }
      ],
      pa: [
        { text: "kis paude nu paani dena hai", label: "💧 ਕਿਸ ਪੌਦੇ ਨੂੰ ਪਾਣੀ ਦੇਣਾ ਹੈ?" },
        { text: "kis paude nu bimari hai", label: "🚨 ਕਿਸ ਪੌਦੇ ਵਿੱਚ ਜੜ੍ਹ ਗਲਣ ਦਾ ਖ਼ਤਰਾ ਹੈ?" },
        { text: "pauda 13 kive hai", label: "🔍 ਪੌਦਾ 13 ਬਾਰੇ ਦੱਸੋ" }
      ],
      or: [
        { text: "kouthi pani deba", label: "💧 କେଉଁ ଗଛକୁ ପାଣି ଦେବାକୁ ପଡିବ?" },
        { text: "kouthi roga achhi", label: "🚨 କେଉଁ ଗଛରେ ଚେର ସଢ଼ିବା ବିପଦ ଅଛି?" },
        { text: "gacha 13 bishayare", label: "🔍 ଗଛ ୧୩ ବିଷୟରେ କୁହନ୍ତୁ" }
      ],
      en: [
        { text: "which plant needs water", label: "💧 Which plant needs water? (Irrigation check)" },
        { text: "which plant has root rot risk", label: "🚨 Which plant has root disease / risk?" },
        { text: "which plant is overwatered", label: "⚠️ Which plant is overwatered / saturated?" },
        { text: "tell me about plant 13", label: "🔍 Tell me about Plant 13" },
        { text: "how is my field health", label: "🌾 How is my overall field health?" }
      ]
    };

    const chips = CHIPS_BY_LANG[lang] || CHIPS_BY_LANG.en;
    list.innerHTML = chips.map(c => `
      <button class="voice-chip" onclick="VoiceAssistant.queryFromText('${c.text.replace(/'/g, "\\'")}')">
        ${c.label}
      </button>
    `).join("");
  }

  function openVoiceModal() {
    const modal = document.getElementById("voice-assistant-modal");
    if (modal) modal.classList.add("open");
  }

  function closeModal() {
    const modal = document.getElementById("voice-assistant-modal");
    if (modal) modal.classList.remove("open");
    stopListening();
  }

  function updateUIState(listening) {
    const wave = document.getElementById("voice-wave-anim");
    const status = document.getElementById("voice-status-label");
    const btn = document.getElementById("btn-mic-toggle");
    const lang = I18n.getCurrentLang();

    if (wave) wave.classList.toggle("active", listening);
    if (status) {
      if (listening) {
        status.textContent = lang === "ta" ? "பேசுங்கள், கேட்டுக்கொண்டிருக்கிறது... (Listening)" : "Listening to your voice...";
      } else {
        status.textContent = lang === "ta" ? "பேச மைக்ரோஃபோனைத் தொடவும் அல்லது கேள்வியைத் தேர்ந்தெடுக்கவும்:" : "Tap microphone to speak or click a question below:";
      }
    }
    if (btn) {
      btn.textContent = listening ? "⏹️ Stop Listening" : "🎙️ Speak Now";
      btn.classList.toggle("btn-danger", listening);
      btn.classList.toggle("btn-primary", !listening);
    }
  }

  function showTranscript(text) {
    const el = document.getElementById("voice-transcript-display");
    if (el) {
      el.style.display = "block";
      el.innerHTML = `<strong>👤 Farmer Query:</strong> "${text}"`;
    }
  }

  function showAssistantResponse(text, targetPlant) {
    const el = document.getElementById("voice-response-display");
    if (!el) return;

    el.style.display = "block";

    let plantCardHtml = "";
    if (targetPlant) {
      const isHigh = targetPlant.status === "High Risk";
      const isWatch = targetPlant.status === "Watch";
      const statusClass = isHigh ? "high" : (isWatch ? "watch" : "healthy");
      const statusLabel = isHigh ? I18n.t("highRisk") : (isWatch ? I18n.t("needsReview") : I18n.t("healthy"));

      plantCardHtml = `
        <div style="margin-top: 10px; padding: 12px; background: #FFFFFF; border: 1.5px solid var(--border-color); border-radius: var(--radius-md); box-shadow: var(--shadow-sm); text-align: left;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <strong style="font-size: 0.92rem; color: var(--text-main);">📍 Target: Plant ${targetPlant.id}</strong>
            <span class="status-badge ${statusClass}">${statusLabel}</span>
          </div>
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; font-size: 0.78rem; margin-bottom: 10px;">
            <div>💧 Moisture: <strong>${targetPlant.moisture}%</strong></div>
            <div>⚡ Impedance: <strong>${targetPlant.impedance} Ω</strong></div>
            <div>⚠️ Risk: <strong>${targetPlant.riskScore}%</strong></div>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn btn-sm btn-primary" style="flex: 1; font-size: 0.78rem; padding: 6px 10px; font-weight: 700;" onclick="VoiceAssistant.viewOnFieldMap(${targetPlant.id})">
              🌾 Show on 4×5 Grid & Move Rover &rarr;
            </button>
            <button class="btn btn-sm btn-outline" style="font-size: 0.78rem; padding: 6px 10px;" onclick="VoiceAssistant.repeatLastSpeech()">
              🔊 Repeat Voice
            </button>
          </div>
        </div>
      `;
    }

    el.innerHTML = `
      <div style="margin-bottom: 4px; line-height: 1.5;"><strong>🌱 RootX Assistant:</strong> ${text}</div>
      ${plantCardHtml}
    `;
  }

  return {
    init,
    startListening,
    stopListening,
    toggleMic,
    openVoiceModal,
    closeModal,
    refreshChips,
    queryFromText: (text) => handleQuery(text),
    handleQuery,
    viewOnFieldMap,
    repeatLastSpeech,
    setVoiceRate: (rate) => { voiceRate = rate; },
    setVoiceVolume: (vol) => { voiceVolume = vol; },
    setMuted: (muted) => { isVoiceMuted = muted; }
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = VoiceAssistant;
}
