const WORDS = {
  en: {
    title: 'Try xPanel in your browser', lead: 'Choose a portal. No sign-in, and nothing to install.',
    server: 'For the server administrator and resellers: accounts, plans, security, backups.', account: 'For the account owner: websites, domains, databases, files.', mail: 'For the mailbox user: mail, calendar, contacts.',
    open: 'Open', note: 'The screens are the real interface with data recorded from a test server. Changes are not saved.', install: 'Install xPanel on your own server', language: 'العربية',
  },
  ar: {
    title: 'جرّب xPanel من المتصفح', lead: 'اختر واجهة. بلا تسجيل دخول وبلا تثبيت.',
    server: 'لمدير الخادم والموزّعين: الحسابات والباقات والحماية والنسخ الاحتياطي.', account: 'لصاحب الحساب: المواقع والنطاقات وقواعد البيانات والملفات.', mail: 'لمستخدم البريد: الرسائل والتقويم وجهات الاتصال.',
    open: 'فتح', note: 'الشاشات هي الواجهة الحقيقية، وبياناتها مسجّلة من خادم تجريبي. لا يُحفظ أي تغيير.', install: 'تثبيت xPanel على خادمك', language: 'English',
  },
}
const saved = () => { try { return localStorage.getItem('xpanel_ui_locale') } catch { return null } }
const show = (lang) => {
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = WORDS[lang][e.dataset.t]
  for (const e of document.querySelectorAll('[data-go]')) e.href = `${e.dataset.go}/?lang=${lang}`
  for (const e of document.querySelectorAll('[data-site]')) e.href = `https://xpanel.atyaf.co/${lang === 'ar' ? 'ar/' : ''}${e.dataset.site}`
  const button = document.getElementById('language'); button.textContent = WORDS[lang].language; button.lang = lang === 'ar' ? 'en' : 'ar'
}
let lang = new URLSearchParams(location.search).get('lang') ?? saved() ?? (navigator.language?.startsWith('ar') ? 'ar' : 'en')
if (!WORDS[lang]) lang = 'en'
show(lang)
document.getElementById('language').addEventListener('click', () => { lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('xpanel_ui_locale', lang) } catch { /* private mode */ } show(lang) })
