import type { Lang } from './types.ts';

export const i18n = {
  ar: {
    tagline: 'محرك تحويل الخبرة البشرية إلى خدمات مجتمعية تفاعلية',
    navInterview: 'إدخال مقابلة ميدانية',
    navLab: 'معمل المبادرات',
    navLearn: 'أريد أن أتعلم',
    navObservatory: 'مرصد الأثر',
    testModeLabel: 'وضع الاختبار',
    testBannerText: 'وضع الاختبار المعزول نشط — جميع البيانات هنا مفصولة تماماً عن بيئة الإنتاج.',
    sysCheckBtn: 'فحص جاهزية المنصة',
    wipeTestBtn: 'مسح بيانات الاختبار',
    langSwitch: 'English',

    teamPortalBtn: 'بوابة الفريق',
    lockPortalBtn: 'خروج الفريق',
    previewAsLearnerBtn: 'معاينة كمتعلم',
    previewBannerText: 'أنت تعاين المنصة الآن بوضع «المتعلم» — أدوات الفريق مخفية مؤقتاً.',
    exitPreviewBtn: 'العودة إلى بوابة الفريق',
    teamModalTitle: 'بوابة منفّذي المبادرة',
    teamModalDesc:
      'هذا القسم مخصص للفريق التطوعي لإجراء المقابلات الميدانية، بناء المبادرات، واعتمادها للنشر. أدخل رمز الوصول للمتابعة.',
    teamSetupDesc:
      'لم يتم تعيين رمز دخول الفريق بعد في إعدادات البيئة. قم بإنشاء رمز دخول آمن (6 أحرف على الأقل) لبدء استخدام بوابة الفريق.',
    teamCodeLabel: 'رمز دخول الفريق',
    teamCodePlaceholder: 'أدخل رمز الوصول السري',
    teamCodeConfirmLabel: 'تأكيد رمز الدخول',
    teamCodeConfirmPlaceholder: 'أعد إدخال رمز الوصول',
    teamCodeMismatch: 'رمزا الدخول غير متطابقين.',
    teamCodeTooShort: 'يجب أن يتكون رمز الدخول من 6 أحرف على الأقل.',
    teamCodeError: 'رمز الدخول غير صحيح. حاول مجدداً.',
    unlockPortalBtn: 'دخول بوابة الفريق',
    setupPortalBtn: 'حفظ الرمز والدخول لبوابة الفريق',

    flowEngine: 'محرك أثر الذكي',
    cat_smart_lessons: '📖 دروس ذكية',
    cat_simulations: '🎮 محاكاة',
    cat_practical_drills: '🧠 تدريبات',
    cat_ai_mentorship: '💬 إرشاد',
    cat_assessments: '📋 اختبارات',
    cat_action_plans: '👣 خطط عملية',
    flowLearn: '🎓 أريد أن أتعلم',
    flowPass: '✦ مرّر الأثر',

    studioBadge: 'استوديو الفريق التطوعي الميداني',
    studioTitle: 'إدخال مقابلة ميدانية',
    studioSub:
      'سجّل المقابلة صوتياً مباشرة، أو ارفع تسجيلاً مسبقاً، أو الصق النص. سيقوم Gemini بالتفريغ واكتشاف النواقص واقتراح أسئلة متابعة فورية قبل استخلاص المعرفة الضمنية.',
    newSessionBtn: '+ مقابلة ميدانية جديدة',

    metaTitle: 'بيانات صاحب الخبرة (اختياري)',
    metaPrivacy: 'إخفاء الاسم الحقيقي (خصوصية)',
    metaNameLabel: 'الاسم أو اللقب',
    metaFieldLabel: 'المجال أو الدور',
    metaLocationLabel: 'الموقع / المجتمع',

    methodRecord: 'تسجيل صوتي مباشر',
    methodUpload: 'رفع تسجيل صوتي',
    methodText: 'لصق نص / ملف',
    recReady: 'جاهز للتسجيل الميداني المباشر',
    recActive: 'جاري التسجيل الصوتي المباشر...',
    recPaused: 'التسجيل متوقف مؤقتاً',
    btnStartRec: 'بدء التسجيل',
    btnPauseRec: 'إيقاف مؤقت',
    btnResumeRec: 'استئناف',
    btnStopRec: 'إنهاء وحفظ المقطع',

    dropAudioTitle: 'اسحب ملف التسجيل الصوتي هنا أو اضغط للاختيار',
    dropAudioSub: 'يدعم: MP3, WAV, M4A, WEBM, OGG (يفضّل أقل من 15MB للتحليل السريع)',
    pasteTextLabel: 'نص المقابلة أو ملاحظات الفريق الميداني',
    uploadTxtBtn: '📄 رفع ملف نصي (.txt / .md)',
    pasteTextPlaceholder: 'الصق هنا نص المقابلة الميدانية الكامل أو ملاحظات المتطوع...',
    followUpNotesLabel: 'ملاحظات أو إجابات متابعة إضافية (اختياري):',

    btnDetectGaps: 'تحليل النواقص واقتراح أسئلة متابعة',
    btnExtractKnowledge: 'تفريغ واستخلاص المعرفة الضمنية',
    extractWaitingTitle: 'بطاقة استخلاص المعرفة الضمنية',
    extractWaitingDesc:
      'بعد إدخال التسجيل الصوتي أو النص والضغط على «تفريغ واستخلاص المعرفة الضمنية»، سيظهر هنا التفريغ الكامل مع فصل الحقائق عن المعرفة الضمنية وفحص الجودة لمراجعتها واعتمادها.',

    labBadge: 'البحث الموثّق • التوليد الديناميكي • الاعتماد البشري',
    labTitle: 'معمل المبادرات',
    labSub:
      'حوّل الخبرات البشرية المعتمدة إلى مبادرات رقمية تفاعلية (دروس ذكية، محاكاة، تدريبات، إرشاد، اختبارات، خطط عملية) مبنية على بحث مجتمعي موثّق عبر Google Search.',
    labExpsHeading: '1. الخبرات البشرية المعتمدة (جاهزة للبحث وبناء المبادرة)',
    labQueueHeading: '2. بوابة المراجعة والاعتماد البشري للمبادرات الرقمية',

    learnBadge: 'المبادرات المعتمدة الجاهزة للتفاعل',
    learnTitle: 'أريد أن أتعلم',
    learnSub: 'كل مبادرة هنا هي تجربة تفاعلية حقيقية مولّدة من خبرة بشرية ميدانية وبحث مجتمعي موثّق.',

    obsBadge: 'بيانات فعلية 100% • بدون أرقام وهمية',
    obsTitle: 'مرصد الأثر والتعلم المجتمعي المستمر',
    runAnalyzerBtn: 'تحليل التعلم المجتمعي بالذكاء الاصطناعي',
    kpiExps: 'الخبرات المعتمدة',
    kpiInits: 'المبادرات المنشورة',
    kpiLearners: 'جلسات التقييم المسجّلة',
    kpiTransfers: 'انتقالات الأثر',
    lineageTitle: 'خريطة السلالة المعرفية وانتقال الأثر (Interactive Lineage Map)',
    lineageSub: 'خبرة بشرية ← مبادرة تفاعلية ← مستفيد ← مرّر الأثر',
    chainsListTitle: 'سلاسل تمرير الأثر الفعلية (Pass the Impact)',
    sessionsListTitle: 'جلسات التعلم والفجوات المعرفية المرصودة',

    diagTitle: 'فحص جاهزية المنصة (System Check)',
    diagRerunBtn: 'إعادة الفحص',
    closeBtn: 'إغلاق',

    passModalTitle: 'مرّر الأثر لشخص آخر',
    passModalDesc:
      'أخبرنا لمن تريد تمرير هذه المنفعة وسياقه، ليولّد الذكاء الاصطناعي رسالة معرفية مبسطة ومخصصة له مرفقاً برابط تتبع فريد.',
    senderNameLabel: 'اسمك (المستفيد الحالي)',
    recipientNameLabel: 'اسم أو صفة الشخص المستهدف',
    recipientContextLabel: 'سياقه أو التحدي الذي يواجهه',
    generatePassBtn: 'توليد رسالة الأثر المخصصة والرابط',

    wipeModalTitle: 'تأكيد مسح بيانات الاختبار',
    wipeModalDesc:
      'سيتم حذف جميع الخبرات والمبادرات والجلسات داخل وضع الاختبار المعزول فقط. بيانات الإنتاج لن تتأثر نهائياً.',
    cancelBtn: 'إلغاء',
    confirmWipeBtn: 'مسح الآن',
    retryBtn: 'إعادة المحاولة',
    footerTag: 'محرك ذكي يحوّل الخبرة البشرية إلى خدمات مجتمعية تفاعلية وأثر متضاعف',
  },
  en: {
    tagline: 'Intelligent Engine Transforming Human Experience into Interactive Community Services',
    navInterview: 'Field Interview',
    navLab: 'Initiative Lab',
    navLearn: 'I Want to Learn',
    navObservatory: 'Impact Observatory',
    testModeLabel: 'Test Mode',
    testBannerText: 'Isolated Test Mode Active — All data here is strictly separated from Production.',
    sysCheckBtn: 'Run System Check',
    wipeTestBtn: 'Clear Test Data',
    langSwitch: 'العربية',

    teamPortalBtn: 'Team Portal',
    lockPortalBtn: 'Lock Portal',
    previewAsLearnerBtn: 'Preview as Learner',
    previewBannerText: 'You are previewing as a Learner — Executor tools are temporarily hidden.',
    exitPreviewBtn: 'Return to Team Portal',
    teamModalTitle: 'Initiative Executor Portal',
    teamModalDesc:
      'Restricted to the volunteer team for conducting field interviews, building initiatives, and publishing. Enter the Team Access Code to continue.',
    teamSetupDesc:
      'No Team Access Code is configured in environment secrets yet. Create a secure team passcode (at least 6 characters) to unlock the portal.',
    teamCodeLabel: 'Team Access Code',
    teamCodePlaceholder: 'Enter secret access code',
    teamCodeConfirmLabel: 'Confirm Access Code',
    teamCodeConfirmPlaceholder: 'Re-enter access code',
    teamCodeMismatch: 'Access codes do not match.',
    teamCodeTooShort: 'Access code must be at least 6 characters.',
    teamCodeError: 'Invalid access code. Please try again.',
    unlockPortalBtn: 'Unlock Team Portal',
    setupPortalBtn: 'Save Code & Unlock Portal',

    flowEngine: 'ATHAR AI Engine',
    cat_smart_lessons: '📖 Smart Lessons',
    cat_simulations: '🎮 Simulations',
    cat_practical_drills: '🧠 Practical Drills',
    cat_ai_mentorship: '💬 AI Mentorship',
    cat_assessments: '📋 Assessments',
    cat_action_plans: '👣 Action Plans',
    flowLearn: '🎓 I Want to Learn',
    flowPass: '✦ Pass the Impact',

    studioBadge: 'Volunteer Field Interview Studio',
    studioTitle: 'Field Interview Studio',
    studioSub:
      'Record a field interview directly, upload an audio recording, or paste/upload a transcript. Gemini transcribes, detects missing gaps, suggests live follow-up questions, and extracts tacit knowledge.',
    newSessionBtn: '+ New Field Interview',

    metaTitle: 'Interviewee Metadata (Optional)',
    metaPrivacy: 'Keep name private (Alias only)',
    metaNameLabel: 'Name or Alias',
    metaFieldLabel: 'Field / Role',
    metaLocationLabel: 'Location / Community',

    methodRecord: 'Direct Audio',
    methodUpload: 'Upload Audio',
    methodText: 'Paste / Upload Text',
    recReady: 'Ready for direct field recording',
    recActive: 'Recording field audio live...',
    recPaused: 'Recording paused',
    btnStartRec: 'Start Recording',
    btnPauseRec: 'Pause',
    btnResumeRec: 'Resume',
    btnStopRec: 'Stop & Save Clip',

    dropAudioTitle: 'Drag & drop an audio file here, or click to browse',
    dropAudioSub: 'Supports: MP3, WAV, M4A, WEBM, OGG (recommended under 15MB)',
    pasteTextLabel: 'Interview Transcript or Field Notes',
    uploadTxtBtn: '📄 Upload Text File (.txt / .md)',
    pasteTextPlaceholder: 'Paste the full field interview transcript or volunteer notes here...',
    followUpNotesLabel: 'Additional Follow-up Answers or Notes (Optional):',

    btnDetectGaps: 'Detect Gaps & Suggest Follow-up Questions',
    btnExtractKnowledge: 'Transcribe & Extract Tacit Knowledge',
    extractWaitingTitle: 'Tacit Knowledge Extraction Card',
    extractWaitingDesc:
      'Once you provide audio or text and click "Transcribe & Extract Tacit Knowledge", the editable transcript, observed facts, tacit knowledge, and quality check will appear here for human approval.',

    labBadge: 'Grounded Research • Dynamic Generation • Human Approval',
    labTitle: 'Initiative Lab',
    labSub:
      'Transform approved human experiences into playable interactive initiatives (Smart Lessons, Simulations, Practical Drills, AI Mentorship, Assessments, Action Plans) backed by Google Search research.',
    labExpsHeading: '1. Approved Human Experiences (Ready for Research & Generation)',
    labQueueHeading: '2. Human Review & Approval Queue',

    learnBadge: 'Approved Interactive Digital Services',
    learnTitle: 'I Want to Learn',
    learnSub:
      'Every initiative here is a playable learning & training service dynamically generated from real field interviews and verified research.',

    obsBadge: '100% Real Data • Zero Mock Metrics',
    obsTitle: 'Impact Observatory & Continuous Learning',
    runAnalyzerBtn: 'Run AI Community Learning Analyzer',
    kpiExps: 'Approved Experiences',
    kpiInits: 'Published Initiatives',
    kpiLearners: 'Recorded assessments',
    kpiTransfers: 'Impact Transfers',
    lineageTitle: 'Interactive Impact Lineage Map',
    lineageSub: 'Human Experience → Interactive Initiative → Learner → Pass the Impact',
    chainsListTitle: 'Real Impact Transfer Chains (Pass the Impact)',
    sessionsListTitle: 'Observed Learner Sessions & Knowledge Gaps',

    diagTitle: 'Platform Readiness Check (System Check)',
    diagRerunBtn: 'Run Again',
    closeBtn: 'Close',

    passModalTitle: 'Pass the Impact',
    passModalDesc:
      'Tell us who you want to help and their context. Gemini will craft a simplified, personalized knowledge brief paired with a unique referral link.',
    senderNameLabel: 'Your Name (Current Learner)',
    recipientNameLabel: 'Recipient Name or Role',
    recipientContextLabel: 'Their Context or Challenge',
    generatePassBtn: 'Generate Personalized Brief & Tracked Link',

    wipeModalTitle: 'Confirm Clear Test Data',
    wipeModalDesc:
      'This will permanently delete all experiences, initiatives, and sessions in Isolated Test Mode only. Production data is untouched.',
    cancelBtn: 'Cancel',
    confirmWipeBtn: 'Clear Now',
    retryBtn: 'Retry',
    footerTag: 'An intelligent engine transforming human experience into interactive community services',
  },
} as const;

export type I18nDict = (typeof i18n)[Lang];
