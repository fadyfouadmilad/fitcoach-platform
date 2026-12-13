import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Check, Star, Award, ArrowRight, Instagram, Phone } from 'lucide-react';
import api, { videoService, cmsService } from '../services/api';
import { useTranslation } from 'react-i18next';
import { usePwa } from '../context/PwaContext';

const Home = () => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const pwa = usePwa();
  const [coachImages, setCoachImages] = useState([
    '/static/images/captain/dumble raise.jpeg',
    '/static/images/captain/gray image .jpeg',
    '/static/images/captain/push_up.png',
    '/static/images/captain/triceps.png',
    '/static/images/captain/rope .jpeg'
  ]);
  const [activeSlide, setActiveSlide] = useState(0);

  // CMS States
  const [cmsHome, setCmsHome] = useState(null);
  const [cmsCoach, setCmsCoach] = useState(null);
  const [cmsPlans, setCmsPlans] = useState([]);
  const [cmsTrans, setCmsTrans] = useState([]);
  const [cmsTestimonials, setCmsTestimonials] = useState([]);
  const [cmsSettings, setCmsSettings] = useState({ currency: 'EGP' });

  // Load CMS data from backend
  useEffect(() => {
    const fetchCmsData = async () => {
      try {
        const [homeRes, coachRes, subsRes, transRes, testiRes, galleryRes, settingsRes] = await Promise.all([
          cmsService.getHomepage(),
          cmsService.getCoachInfo(),
          cmsService.getSubscriptions(),
          cmsService.getTransformations(),
          cmsService.getTestimonials(),
          cmsService.getGallery(),
          cmsService.getSettings()
        ]);

        if (homeRes.data.success && homeRes.data.data) setCmsHome(homeRes.data.data);
        if (coachRes.data.success && coachRes.data.data) setCmsCoach(coachRes.data.data);
        if (subsRes.data.success && subsRes.data.data) setCmsPlans(subsRes.data.data);
        if (transRes.data.success && transRes.data.data) setCmsTrans(transRes.data.data);
        if (testiRes.data.success && testiRes.data.data) setCmsTestimonials(testiRes.data.data);
        if (galleryRes.data.success && galleryRes.data.data) {
          const images = galleryRes.data.data.filter(g => g.category === 'gym').map(g => g.file_path);
          if (images.length > 0) setCoachImages(images);
        }
        if (settingsRes.data.success && settingsRes.data.data) setCmsSettings(settingsRes.data.data);

      } catch (err) {
        console.warn('Unable to load CMS data from API, using default fallbacks.');
      }
    };
    fetchCmsData();
  }, []);

  // Carousel timer for coach profile slideshow
  useEffect(() => {
    if (coachImages.length === 0) return;
    const interval = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % coachImages.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [coachImages]);

  // 1000.00 -> "1,000" (keeps real decimals such as 999.5)
  const fmtMoney = (v) => Number(v || 0).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', { maximumFractionDigits: 2 });
  const monthsLabel = (n) => (lang === 'ar' ? (n === 1 ? 'شهر' : n === 2 ? 'شهرين' : 'أشهر') : (n === 1 ? 'Month' : 'Months'));

  // Dynamic WhatsApp generator
  const getWhatsAppLink = (plan) => {
    const coachName = lang === 'ar' ? 'أحمد' : 'Ahmed';
    const planName = lang === 'ar' ? plan.name_ar : plan.name_en;
    const finalPrice = plan.discount > 0 ? plan.discount : plan.price;
    const duration = plan.duration_months === 1 
      ? (lang === 'ar' ? 'شهر واحد' : '1 Month') 
      : plan.duration_months === 2 
      ? (lang === 'ar' ? 'شهرين' : '2 Months') 
      : `${plan.duration_months} ${lang === 'ar' ? 'أشهر' : 'Months'}`;

    const text = lang === 'ar' 
      ? `مرحباً كابتن ${coachName}،

أود الاشتراك في باقة:
*${planName}*

السعر:
*${fmtMoney(finalPrice)} ${cmsSettings.currency || 'EGP'}*

المدة:
*${duration}*

من فضلك أخبرني بالخطوات التالية.`
      : `Hello Coach ${coachName},

I would like to subscribe to:
*${planName}*

Price:
*${fmtMoney(finalPrice)} ${cmsSettings.currency || 'EGP'}*

Duration:
*${duration}*

Please tell me the next steps.`;

    const whatsappNumber = cmsHome?.contact_whatsapp || '201149574125';
    return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`;
  };

  const plans = [
    {
      title: t('home.planMonth'),
      oldPrice: '2000 EGP',
      newPrice: '1000 EGP',
      period: t('home.planPeriodMonth'),
      badge: t('home.planDiscount'),
      featured: false,
      features: [
        t('home.featPersonalized'),
        t('home.featNutrition'),
        t('home.featProgress'),
        t('home.featSupport')
      ]
    },
    {
      title: t('home.plan2Month'),
      oldPrice: '3000 EGP',
      newPrice: '1500 EGP',
      period: t('home.planPeriod2Month'),
      badge: t('home.planFeatured'),
      featured: true,
      features: [
        t('home.featAllMonthly'),
        t('home.featBodyMeasurements'),
        t('home.featBiWeeklyCheckins'),
        t('home.featCustomDiets')
      ]
    },
    {
      title: t('home.plan3Month'),
      oldPrice: '4000 EGP',
      newPrice: '2000 EGP',
      period: t('home.planPeriod3Month'),
      badge: t('home.planDiscount'),
      featured: false,
      features: [
        t('home.featAll2Month'),
        t('home.featTransformPhoto'),
        t('home.featVideoConsultations'),
        t('home.featLifestyle')
      ]
    }
  ];

  return (
    <div className="landing-page">
      {/* Hero Section */}
      <section id="home" className="hero">
        <div className="hero-overlay"></div>
        <div className="container hero-container">
          <div className="hero-content">
            <h1 className="hero-title animate-fade-in-up">{cmsHome ? (lang === 'ar' ? cmsHome.hero_title_ar : cmsHome.hero_title_en) : t('home.heroTitle')}</h1>
            <p className="hero-subtitle">{cmsHome ? (lang === 'ar' ? cmsHome.hero_subtitle_ar : cmsHome.hero_subtitle_en) : t('home.heroSubtitle')}</p>
            <a href="#plans" className="btn btn-gold">
              {cmsHome ? (lang === 'ar' ? cmsHome.hero_button_text_ar : cmsHome.hero_button_text_en) : t('home.subscribeNow')} <ArrowRight size={18} />
            </a>
          </div>

          <div className="hero-right-col animate-fade-in">
            <div className="phone-mockup">
              <div className="phone-frame">
                <div className="phone-notch"></div>
                <div className="phone-screen">
                  <img 
                    src={cmsCoach?.profile_image || "/static/images/captain/gray image .jpeg"} 
                    alt="Coach Training" 
                    className="phone-image" 
                  />
                </div>
                <div className="phone-home"></div>
              </div>
            </div>

            {/* Download App Section */}
            {pwa?.installState !== 'installed' && (
              <div className="download-app-wrapper">
                <h3 className="download-title">{t('home.downloadTitle')}</h3>
                <p className="download-subtitle">{t('home.downloadSubtitle')}</p>
                
                <div className="download-buttons">
                  <button 
                    onClick={() => {
                      console.log('[PWA Click] Clicked "Download for iPhone". Sending event to PwaContext.');
                      pwa.triggerInstall('ios');
                    }} 
                    className="download-btn app-store-btn"
                    aria-label={t('home.downloadForIphoneSub') + ' ' + t('home.downloadForIphoneMain')}
                  >
                    <i className="fab fa-apple download-btn-icon"></i>
                    <div className="download-btn-text">
                      <span className="download-btn-sub">{t('home.downloadForIphoneSub')}</span>
                      <span className="download-btn-main">{t('home.downloadForIphoneMain')}</span>
                    </div>
                  </button>

                  <button 
                    onClick={() => {
                      console.log('[PWA Click] Clicked "Download for Android". Sending event to PwaContext.');
                      pwa.triggerInstall('android');
                    }} 
                    className="download-btn google-play-btn"
                    aria-label={t('home.downloadForAndroidSub') + ' ' + t('home.downloadForAndroidMain')}
                  >
                    <i className="fab fa-android download-btn-icon"></i>
                    <div className="download-btn-text">
                      <span className="download-btn-sub">{t('home.downloadForAndroidSub')}</span>
                      <span className="download-btn-main">{t('home.downloadForAndroidMain')}</span>
                    </div>
                  </button>

                  <button 
                    onClick={() => {
                      console.log('[PWA Click] Clicked "Download for Desktop". Sending event to PwaContext.');
                      pwa.triggerInstall('desktop');
                    }} 
                    className="download-btn microsoft-btn"
                    aria-label={t('home.downloadForDesktopSub') + ' ' + t('home.downloadForDesktopMain')}
                  >
                    <i className="fas fa-desktop download-btn-icon"></i>
                    <div className="download-btn-text">
                      <span className="download-btn-sub">{t('home.downloadForDesktopSub')}</span>
                      <span className="download-btn-main">{t('home.downloadForDesktopMain')}</span>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Floating badges */}
          <div className="floating-transformations">
            <div className="transformation-float float-1">
              <img src="/static/images/transformations/trans 1.png" alt="Transform 1" />
              <div className="transformation-badge">
                <span>-15kg</span>
              </div>
            </div>
            <div className="transformation-float float-2">
              <img src="/static/images/transformations/trans 2.png" alt="Transform 2" />
              <div className="transformation-badge">
                <span>3 Months</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Coach */}
      <section id="about" className="about padding-section">
        <div className="container">
          <div className="about-grid">
            <div className="about-text">
              <h2>{cmsHome ? (lang === 'ar' ? cmsHome.about_title_ar : cmsHome.about_title_en) : t('home.aboutTitle')}</h2>
              <div className="line-accent"></div>
              <p>{cmsHome ? (lang === 'ar' ? cmsHome.about_text1_ar : cmsHome.about_text1_en) : t('home.aboutText1')}</p>
              <p>{cmsHome ? (lang === 'ar' ? cmsHome.about_text2_ar : cmsHome.about_text2_en) : t('home.aboutText2')}</p>
              <p>{cmsHome ? (lang === 'ar' ? cmsHome.about_text3_ar : cmsHome.about_text3_en) : t('home.aboutText3')}</p>
              <div className="about-stats">
                <div className="stat-item">
                  <span className="stat-number">{cmsHome?.experience_years || 7}+</span>
                  <span className="stat-label">{t('home.yearsExperience')}</span>
                </div>
                <div className="stat-item">
                  <span className="stat-number stat-text">{cmsHome ? (lang === 'ar' ? cmsHome.certified_label_ar : cmsHome.certified_label_en) : 'NASM'}</span>
                  <span className="stat-label">{t('home.certified')}</span>
                </div>
              </div>
            </div>

            <div className="about-image">
              <div className="coach-carousel">
                <div className="carousel-track">
                  {coachImages.map((imgSrc, index) => (
                    <div 
                      key={index} 
                      className={`carousel-slide ${index === activeSlide ? 'active' : ''}`}
                    >
                      <img src={imgSrc} alt={`Coach slide ${index}`} loading="lazy" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Certifications */}
      <section id="certifications" className="certifications padding-section bg-secondary-dark">
        <div className="container">
          <h2>{t('home.certTitle')}</h2>
          <p className="section-subtitle">{t('home.certSubtitle')}</p>
          
          <div className="certs-grid">
            {cmsCoach?.certificates && cmsCoach.certificates.length > 0 ? (
              cmsCoach.certificates.map((cert, idx) => (
                <div className="cert-card" key={idx}>
                  <div className="cert-icon">
                    <Award size={32} />
                  </div>
                  <h3>{lang === 'ar' ? cert.title_ar : cert.title_en}</h3>
                  <p>{cert.year}</p>
                  <span className="cert-year">{t('home.certCertified', 'Certified')}</span>
                </div>
              ))
            ) : (
              <>
                <div className="cert-card">
                  <div className="cert-icon">
                    <Award size={32} />
                  </div>
                  <h3>NASM CPT</h3>
                  <p>Certified Personal Trainer - Expiration: July 2027</p>
                  <span className="cert-year">{t('home.certCurrent')}</span>
                </div>
                
                <div className="cert-card">
                  <div className="cert-icon">
                    <Award size={32} />
                  </div>
                  <h3>NASM CSNC</h3>
                  <p>NASM Certified Sports Nutrition Coach</p>
                  <span className="cert-year">{t('home.certCertified')}</span>
                </div>
                
                <div className="cert-card">
                  <div className="cert-icon">
                    <Award size={32} />
                  </div>
                  <h3>First Aid Certified</h3>
                  <p>CPR and First Aid Certification</p>
                  <span className="cert-year">{t('home.certCertified')}</span>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Success Stories */}
      <section id="results" className="results padding-section">
        <div className="container">
          <h2>{t('home.successTitle')}</h2>
          <p className="section-subtitle">{t('home.successSubtitle')}</p>
          <div className="transformations-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem' }}>
            {cmsTrans && cmsTrans.length > 0 ? (
              cmsTrans.map((trans) => (
                <div className="transformation-card-wrapper" key={trans.id} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', background: 'rgba(255,255,255,0.02)', padding: '1.25rem', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
                  <div className="before-after-img-container" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', background: '#000', borderRadius: '8px', overflow: 'hidden', height: '220px' }}>
                    <img src={trans.before_image} alt="Before" className="trans-img" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <img src={trans.after_image} alt="After" className="trans-img" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <h4 style={{ margin: '0.25rem 0', fontSize: '1.25rem', fontWeight: '800' }}>{lang === 'ar' ? trans.title_ar : trans.title_en}</h4>
                    <p style={{ margin: '0.5rem 0 0.75rem 0', fontSize: '0.9rem', color: 'var(--text-muted)', minHeight: '40px' }}>{lang === 'ar' ? trans.description_ar : trans.description_en}</p>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: '1.5rem', marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--accent-blue-light)', fontWeight: 700 }}>
                      <span>{trans.weight_metric}</span>
                      <span>{trans.duration_weeks} {lang === 'ar' ? 'أسبوع' : 'Weeks'}</span>
                      <span>{trans.category}</span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <>
                <div className="transformation-card-wrapper">
                  <img src="/static/images/transformations/trans 1.png" alt="Transformation 1" className="trans-img" />
                </div>
                <div className="transformation-card-wrapper">
                  <img src="/static/images/transformations/trans 2.png" alt="Transformation 2" className="trans-img" />
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      {cmsTestimonials && cmsTestimonials.length > 0 && (
        <section id="testimonials" className="testimonials padding-section bg-secondary-dark" style={{ borderTop: '1px solid var(--border-light)' }}>
          <div className="container">
            <h2>{lang === 'ar' ? 'آراء وتقييمات المتدربين' : 'What My Clients Say'}</h2>
            <p className="section-subtitle">{lang === 'ar' ? 'تجارب حقيقية لعملاء حققوا أهدافهم وشاركوا قصصهم.' : 'Real feedback from dedicated clients who transformed their health.'}</p>
            
            <div className="testimonials-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', marginTop: '2.5rem' }}>
              {cmsTestimonials.map((testi) => (
                <div className="testimonial-card card" key={testi.id} style={{ display: 'flex', flexDirection: 'column', background: 'var(--bg-primary)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
                  <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                    <img src={testi.client_image || '/static/images/transformations/trans 1.png'} alt={testi.client_name_en} style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--accent-blue-light)' }} />
                    <div>
                      <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>{lang === 'ar' ? testi.client_name_ar : testi.client_name_en}</h4>
                      <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 700 }}>{lang === 'ar' ? testi.transformation_text_ar : testi.transformation_text_en}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '2px', color: '#eab308', margin: '0.75rem 0' }}>
                    {Array.from({ length: testi.rating }).map((_, i) => <Star key={i} size={14} fill="#eab308" />)}
                  </div>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', margin: 0, fontStyle: 'italic', lineHeight: 1.5 }}>
                    "{lang === 'ar' ? testi.review_ar : testi.review_en}"
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Services / Skills */}
      <section id="skills" className="skills padding-section bg-secondary-dark">
        <div className="container">
          <h2>{t('home.servicesTitle')}</h2>
          <p className="section-subtitle">{t('home.servicesSubtitle')}</p>
          
          <div className="skills-grid">
            {[
              { id: 1, title: t('home.service1Title', 'Body Recomposition'), desc: t('home.service1Desc', 'Expert in transforming body composition through custom workouts.') },
              { id: 2, title: t('home.service2Title', 'Corrective Exercise'), desc: t('home.service2Desc', 'Specialized in fixing movement patterns and correcting muscle imbalances.') },
              { id: 3, title: t('home.service3Title', 'Strength & Conditioning'), desc: t('home.service3Desc', 'Building functional strength and increasing overall athletic performance.') },
              { id: 4, title: t('home.service4Title', 'Program Design'), desc: t('home.service4Desc', 'Creating highly customized, objective training tracks.') },
              { id: 5, title: t('home.service5Title', 'Nutrition Guidance'), desc: t('home.service5Desc', 'Expert nutrition planning, caloric structures, and macro tracking.') },
              { id: 6, title: t('home.service6Title', 'Client Retention'), desc: t('home.service6Desc', 'Helping clients stay motivated and consistent long-term.') }
            ].map((skill) => (
              <div className="skill-card" key={skill.id}>
                <div className="skill-num">{skill.id}</div>
                <h3>{skill.title}</h3>
                <p>{skill.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Subscription Plans */}
      <section id="plans" className="plans padding-section">
        <div className="container">
          <h2>{t('home.plansTitle')}</h2>
          <p className="section-subtitle">{t('home.plansSubtitle')}</p>
          
          <div className="plans-grid">
            {cmsPlans && cmsPlans.length > 0 ? (
              cmsPlans.map((plan) => {
                const finalPrice = plan.discount > 0 ? plan.discount : plan.price;
                const isFeatured = plan.color_theme === 'gold';
                const badge = lang === 'ar' ? plan.badge_ar : plan.badge_en;
                const popular = lang === 'ar' ? plan.popular_label_ar : plan.popular_label_en;
                const btnText = lang === 'ar' ? plan.button_text_ar : plan.button_text_en;

                return (
                  <div className={`plan-card ${plan.color_theme || 'blue'} ${isFeatured ? 'featured' : ''}`} key={plan.id}>
                    {badge && <span className={`plan-badge ${isFeatured ? 'featured-badge' : ''}`}>{badge}</span>}
                    {popular && <div className="popular-ribbon" style={{ position: 'absolute', top: '15px', right: '-10px', background: '#d4af37', color: '#000', padding: '4px 15px', transform: 'rotate(45deg)', fontSize: '0.75rem', fontWeight: 900 }}>{popular}</div>}
                    
                    <h3 className="plan-title">{lang === 'ar' ? plan.name_ar : plan.name_en}</h3>
                    
                    <div className="plan-pricing">
                      {plan.discount > 0 && <span className="old-price" style={{ textDecoration: 'line-through', opacity: 0.5, marginRight: '8px' }}>{fmtMoney(plan.price)} {cmsSettings.currency || 'EGP'}</span>}
                      <span className="new-price">{fmtMoney(finalPrice)} <small className="currency">{cmsSettings.currency || 'EGP'}</small></span>
                      <span className="billing-period">/ {plan.duration_months === 2 && lang === 'ar' ? '' : `${plan.duration_months} `}{monthsLabel(plan.duration_months)}</span>
                    </div>
                    
                    <ul className="plan-features">
                      {plan.services?.filter(s => s.is_enabled !== false).map((svc) => (
                        <li key={svc.id}>
                          <Check size={16} className="check-icon" /> {lang === 'ar' ? svc.title_ar : svc.title_en}
                        </li>
                      ))}
                    </ul>
                    
                    <a 
                      href={getWhatsAppLink(plan)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`btn btn-full ${isFeatured ? 'btn-gold' : 'btn-primary'}`}
                    >
                      {btnText || t('home.planGetStarted')}
                    </a>
                  </div>
                );
              })
            ) : (
              plans.map((plan, idx) => (
                <div 
                  className={`plan-card ${plan.featured ? 'featured' : ''}`} 
                  key={idx}
                >
                  {plan.featured && <span className="plan-badge featured-badge">{plan.badge}</span>}
                  {!plan.featured && <span className="plan-badge">{plan.badge}</span>}
                  
                  <h3 className="plan-title">{plan.title}</h3>
                  
                  <div className="plan-pricing">
                    <span className="old-price">{plan.oldPrice}</span>
                    <span className="new-price">{plan.newPrice}</span>
                    <span className="billing-period">{plan.period}</span>
                  </div>
                  
                  <ul className="plan-features">
                    {plan.features.map((feat, fidx) => (
                      <li key={fidx}>
                        <Check size={16} className="check-icon" /> {feat}
                      </li>
                    ))}
                  </ul>
                  
                  <Link 
                    to="/signup" 
                    className={`btn btn-full ${plan.featured ? 'btn-gold' : 'btn-primary'}`}
                  >
                    {t('home.planGetStarted')}
                  </Link>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="contact padding-section bg-secondary-dark">
        <div className="container text-center">
          <h2>{cmsHome ? (lang === 'ar' ? cmsHome.cta_title_ar : cmsHome.cta_title_en) : t('home.contactTitle')}</h2>
          <p className="section-subtitle">{cmsHome ? (lang === 'ar' ? cmsHome.cta_subtitle_ar : cmsHome.cta_subtitle_en) : t('home.contactSubtitle')}</p>
          
          <div className="social-links">
            <a 
              href={cmsHome?.facebook_link || "https://www.facebook.com/ahmed.hashem.214180/"} 
              target="_blank" 
              rel="noopener noreferrer" 
              className="social-btn facebook"
              aria-label="Facebook Link"
            >
              <Instagram size={20} /> {t('home.facebookBtn')}
            </a>
            <a 
              href={`https://wa.me/${cmsHome?.contact_whatsapp || "201149574125"}`} 
              target="_blank" 
              rel="noopener noreferrer" 
              className="social-btn whatsapp"
              aria-label="WhatsApp Link"
            >
              <Phone size={20} /> {t('home.whatsappBtn')}
            </a>
            <a 
              href={cmsHome?.instagram_link || "https://www.instagram.com/ahmedd_hasheem"} 
              target="_blank" 
              rel="noopener noreferrer" 
              className="social-btn instagram"
              aria-label="Instagram Link"
            >
              <Instagram size={20} /> {t('home.instagramBtn')}
            </a>
          </div>
        </div>
      </section>



      <style>{`
        /* ===== LANDING VIEW SPECIFIC STYLES ===== */
        .landing-page {
          background-color: var(--bg-primary);
        }

        /* Hero Right Column Stacking */
        .hero-right-col {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2rem;
          width: 100%;
          z-index: 6;
        }

        /* Download App Section Container */
        .download-app-wrapper {
          width: 100%;
          max-width: 450px;
          text-align: center;
          background: rgba(15, 23, 36, 0.45);
          backdrop-filter: blur(12px);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-lg);
          padding: 1.5rem;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
          transition: border-color var(--transition-base), box-shadow var(--transition-base);
        }
        
        .download-app-wrapper:hover {
          border-color: rgba(59, 130, 246, 0.25);
          box-shadow: 0 15px 40px rgba(59, 130, 246, 0.1);
        }

        .download-title {
          font-size: 1.25rem;
          font-weight: 800;
          color: var(--text-primary);
          margin-bottom: 0.5rem;
          letter-spacing: -0.02em;
        }

        .download-subtitle {
          font-size: 0.85rem;
          color: var(--text-secondary);
          line-height: 1.4;
          margin-bottom: 1.25rem;
        }

        /* Download Buttons Layout */
        .download-buttons {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          width: 100%;
        }

        @media (min-width: 400px) {
          .download-buttons {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
            gap: 0.5rem;
          }
        }
        
        @media (min-width: 992px) {
          .download-buttons {
            display: flex;
            flex-direction: row;
            flex-wrap: wrap;
            justify-content: center;
            gap: 0.5rem;
          }
        }

        /* Premium Download Button Styles */
        .download-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.6rem;
          padding: 0.6rem 0.85rem;
          background: #090d16;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: var(--radius-md);
          cursor: pointer;
          color: #ffffff;
          transition: all var(--transition-fast);
          text-align: left;
          flex: 1;
          min-height: 48px;
        }

        .download-btn-icon {
          font-size: 1.4rem;
          color: var(--text-primary);
          transition: color var(--transition-fast);
        }

        .download-btn-text {
          display: flex;
          flex-direction: column;
          line-height: 1.1;
        }

        .download-btn-sub {
          font-size: 0.65rem;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--text-muted);
        }

        .download-btn-main {
          font-size: 0.9rem;
          font-weight: 700;
          color: #ffffff;
          margin-top: 1px;
        }

        /* Hover states for premium store buttons */
        .download-btn:hover {
          background: #111827;
          border-color: var(--accent-blue-light);
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(59, 130, 246, 0.15);
        }
        
        .download-btn:active {
          transform: translateY(0);
        }

        /* Brand Colors on Hover Icon */
        .app-store-btn:hover .download-btn-icon {
          color: #a3a3a3;
        }
        .google-play-btn:hover .download-btn-icon {
          color: #34a853;
        }
        .microsoft-btn:hover .download-btn-icon {
          color: #00a4ef;
        }

        /* RTL Layout Button Overrides */
        [dir="rtl"] .download-btn {
          text-align: right;
          flex-direction: row-reverse;
        }

        /* PWA modal styles moved to PwaInstallModal.jsx */
        .pwa-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(3, 5, 10, 0.85);
          backdrop-filter: blur(20px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1.5rem;
          z-index: 99999;
          opacity: 0;
          visibility: hidden;
          transition: opacity 0.28s cubic-bezier(0.4, 0, 0.2, 1), visibility 0.28s;
          animation: pwaFadeIn 0.3s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }
        
        .pwa-modal-overlay.closing {
          opacity: 0 !important;
          visibility: hidden !important;
        }

        .pwa-modal-content {
          background: linear-gradient(135deg, rgba(15, 23, 42, 0.65) 0%, rgba(9, 13, 22, 0.75) 100%);
          backdrop-filter: blur(28px) saturate(180%);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 28px;
          padding: 2.5rem;
          width: 100%;
          max-width: 840px;
          position: relative;
          box-shadow: 0 30px 60px rgba(0, 0, 0, 0.6), 0 0 100px rgba(59, 130, 246, 0.05);
          transform: translateY(20px) scale(0.96);
          transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
          animation: pwaScaleIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }
        
        .pwa-modal-content.closing {
          transform: translateY(20px) scale(0.95) !important;
          opacity: 0 !important;
        }

        .pwa-modal-close {
          position: absolute;
          top: 1.5rem;
          right: 1.5rem;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.06);
          color: var(--text-secondary);
          width: 38px;
          height: 38px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all var(--transition-fast);
          z-index: 10;
        }
        
        .pwa-modal-close:hover {
          background: rgba(239, 68, 68, 0.1);
          border-color: rgba(239, 68, 68, 0.2);
          color: var(--danger);
          transform: rotate(90deg);
        }
        
        [dir="rtl"] .pwa-modal-close {
          right: auto;
          left: 1.5rem;
        }

        /* Split columns grid */
        .pwa-modal-body {
          display: grid;
          grid-template-columns: 1fr;
          gap: 2.5rem;
        }

        @media (min-width: 768px) {
          .pwa-modal-body {
            grid-template-columns: 1.2fr 1.8fr;
          }
        }

        /* Left/Top Section: Brand Hero */
        .pwa-brand-hero {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          justify-content: center;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
          padding-bottom: 2rem;
        }

        @media (min-width: 768px) {
          .pwa-brand-hero {
            border-bottom: none;
            border-right: 1px solid rgba(255, 255, 255, 0.06);
            padding-bottom: 0;
            padding-right: 2rem;
          }
          
          [dir="rtl"] .pwa-brand-hero {
            border-right: none;
            border-left: 1px solid rgba(255, 255, 255, 0.06);
            padding-right: 0;
            padding-left: 2rem;
          }
        }

        .pwa-app-icon-wrapper {
          position: relative;
          margin-bottom: 1.5rem;
        }

        .pwa-app-icon {
          width: 96px;
          height: 96px;
          border-radius: 24px;
          object-fit: cover;
          border: 2px solid rgba(255, 255, 255, 0.1);
          box-shadow: 0 12px 24px rgba(0, 0, 0, 0.4);
          position: relative;
          z-index: 2;
        }

        .pwa-verified-badge {
          position: absolute;
          bottom: -4px;
          right: -4px;
          background: #0b1020;
          color: var(--accent-green);
          font-size: 1.35rem;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 3;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
        }

        .pwa-app-icon-glow {
          position: absolute;
          inset: -10px;
          background: radial-gradient(circle, rgba(59, 130, 246, 0.3) 0%, transparent 70%);
          filter: blur(12px);
          opacity: 0.8;
          z-index: 1;
          pointer-events: none;
        }

        .pwa-app-name {
          font-size: 1.6rem;
          font-weight: 900;
          color: #ffffff;
          margin-bottom: 0.25rem;
          letter-spacing: -0.03em;
        }

        .pwa-app-dev {
          font-size: 0.85rem;
          color: var(--text-muted);
          margin-bottom: 0.75rem;
          font-weight: 500;
        }

        .pwa-app-rating {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          margin-bottom: 2rem;
        }

        .rating-stars {
          color: #fbbf24;
          font-size: 0.8rem;
          display: flex;
          gap: 1px;
        }

        .rating-val {
          font-size: 0.8rem;
          font-weight: 700;
          color: var(--text-secondary);
        }

        .pwa-action-buttons {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          width: 100%;
          max-width: 260px;
        }

        .btn-install-now {
          background: linear-gradient(135deg, var(--accent-blue) 0%, #4f46e5 100%);
          color: #ffffff;
          box-shadow: 0 8px 24px rgba(37, 99, 235, 0.3);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }

        .btn-install-now:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 30px rgba(37, 99, 235, 0.45);
        }

        .btn-continue {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
          color: var(--text-secondary);
        }

        .btn-continue:hover {
          background: rgba(255, 255, 255, 0.06);
          color: #ffffff;
        }

        /* Right/Bottom Section: Details */
        .pwa-details-section {
          display: flex;
          flex-direction: column;
          gap: 2rem;
        }

        .pwa-section-title {
          font-size: 0.95rem;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--text-muted);
          margin-bottom: 1rem;
          text-align: left;
        }
        
        [dir="rtl"] .pwa-section-title {
          text-align: right;
        }

        /* Benefits Grid */
        .pwa-benefits-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 1rem;
        }

        @media (min-width: 480px) {
          .pwa-benefits-grid {
            grid-template-columns: 1fr 1fr;
          }
        }

        .pwa-benefit-card {
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(255, 255, 255, 0.04);
          border-radius: 16px;
          padding: 1rem;
          display: flex;
          gap: 0.75rem;
          align-items: flex-start;
          transition: border-color var(--transition-fast), background var(--transition-fast);
        }

        .pwa-benefit-card:hover {
          border-color: rgba(255, 255, 255, 0.08);
          background: rgba(255, 255, 255, 0.03);
        }

        .benefit-icon-wrapper {
          width: 32px;
          height: 32px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          font-size: 0.95rem;
        }

        .benefit-icon-wrapper.offset-blue {
          background: rgba(59, 130, 246, 0.1);
          color: var(--accent-blue-light);
        }
        .benefit-icon-wrapper.offset-gold {
          background: rgba(251, 191, 36, 0.1);
          color: #fbbf24;
        }
        .benefit-icon-wrapper.offset-green {
          background: rgba(16, 185, 129, 0.1);
          color: var(--accent-green);
        }
        .benefit-icon-wrapper.offset-red {
          background: rgba(239, 68, 68, 0.1);
          color: var(--danger);
        }

        .benefit-texts {
          flex: 1;
          text-align: left;
        }
        
        [dir="rtl"] .benefit-texts {
          text-align: right;
        }

        .benefit-title {
          font-size: 0.85rem;
          font-weight: 700;
          color: #ffffff;
          margin-bottom: 0.15rem;
        }

        .benefit-desc {
          font-size: 0.75rem;
          color: var(--text-secondary);
          line-height: 1.3;
          margin: 0;
        }

        /* PWA Setup Tab Guides */
        .pwa-tabs {
          display: flex;
          background: rgba(0, 0, 0, 0.2);
          border: 1px solid rgba(255, 255, 255, 0.05);
          border-radius: 12px;
          padding: 0.2rem;
          gap: 0.2rem;
          margin-bottom: 1.25rem;
        }

        .pwa-tab-btn {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.4rem;
          padding: 0.55rem 0;
          background: transparent;
          border: none;
          color: var(--text-muted);
          font-size: 0.8rem;
          font-weight: 700;
          border-radius: 8px;
          cursor: pointer;
          transition: all var(--transition-fast);
        }

        .pwa-tab-btn:hover {
          color: #ffffff;
          background: rgba(255, 255, 255, 0.02);
        }

        .pwa-tab-btn.active {
          color: #ffffff;
          background: var(--accent-blue);
          box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
        }

        .pwa-tab-content {
          min-height: auto;
          background: rgba(0, 0, 0, 0.15);
          border: 1px solid rgba(255, 255, 255, 0.03);
          border-radius: 16px;
          padding: 1.25rem;
        }

        .pwa-steps-list {
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
        }

        .pwa-step-item {
          display: flex;
          gap: 0.75rem;
          align-items: flex-start;
          animation: pwaStepFadeIn 0.25s ease-out forwards;
        }

        .pwa-step-number {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: rgba(59, 130, 246, 0.1);
          border: 1px solid rgba(59, 130, 246, 0.2);
          color: var(--accent-blue-light);
          font-size: 0.7rem;
          font-weight: 800;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          margin-top: 1px;
        }

        .pwa-step-desc {
          font-size: 0.85rem;
          color: var(--text-primary);
          line-height: 1.4;
          margin: 0;
          flex: 1;
          text-align: left;
        }
        
        [dir="rtl"] .pwa-step-desc {
          text-align: right;
        }

        .pwa-badge-inline {
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 5px;
          padding: 0.05rem 0.35rem;
          font-size: 0.75rem;
          font-weight: 600;
          color: #ffffff;
          vertical-align: middle;
        }

        .pwa-badge-inline i {
          font-size: 0.7rem;
          color: var(--accent-blue-light);
        }

        .pwa-badge-inline-accent {
          display: inline-block;
          background: var(--accent-blue);
          border-radius: 5px;
          padding: 0.05rem 0.45rem;
          font-size: 0.75rem;
          font-weight: 700;
          color: #ffffff;
          vertical-align: middle;
        }

        /* Keyframes for Modal Animations */
        @keyframes pwaFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes pwaScaleIn {
          from { transform: translateY(20px) scale(0.96); opacity: 0; }
          to { transform: translateY(0) scale(1); opacity: 1; }
        }

        @keyframes pwaStepFadeIn {
          from { transform: translateY(6px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }

        .text-center {
          text-align: center;
        }

        .line-accent {
          width: 80px;
          height: 4px;
          background: var(--accent-blue);
          margin-bottom: 2rem;
          border-radius: var(--radius-full);
        }

        .bg-secondary-dark {
          background-color: var(--bg-surface);
        }

        /* Hero Container adjustments */
        .hero {
          position: relative;
          min-height: 90vh;
          display: flex;
          align-items: center;
          overflow: hidden;
          background: radial-gradient(circle at 80% 20%, rgba(59, 130, 246, 0.15) 0%, transparent 50%), var(--bg-primary);
          padding: 6rem 0;
        }

        .hero-overlay {
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, transparent 70%, var(--bg-primary) 100%);
          pointer-events: none;
        }

        .hero-container {
          display: grid;
          grid-template-columns: 1.2fr 1fr;
          gap: 4rem;
          align-items: center;
          position: relative;
          z-index: 5;
        }

        @media (max-width: 991px) {
          .hero-container {
            grid-template-columns: 1fr;
            text-align: center;
            gap: 3rem;
          }
          
          .hero-content {
            display: flex;
            flex-direction: column;
            align-items: center;
          }
        }

        .hero-title {
          font-size: clamp(2.5rem, 6vw, 4.5rem);
          font-weight: 900;
          letter-spacing: -0.04em;
          line-height: 1.1;
          margin-bottom: 1.5rem;
          background: linear-gradient(135deg, var(--text-primary) 30%, var(--text-secondary) 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }

        .hero-subtitle {
          font-size: clamp(1.1rem, 2.5vw, 1.4rem);
          color: var(--text-secondary);
          margin-bottom: 2.5rem;
          max-width: 500px;
        }

        /* FIXED HERO IMAGE: Desktop centered mockup, object-fit contain to prevent crop */
        .phone-mockup {
          position: relative;
          width: 320px;
          height: 640px;
          margin: 0 auto;
          background: #000000;
          border: 12px solid #1f2937;
          border-radius: 48px;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
          overflow: hidden;
        }

        @media (max-width: 480px) {
          .phone-mockup {
            width: 260px;
            height: 520px;
          }
        }

        .phone-notch {
          position: absolute;
          top: 0;
          left: 50%;
          transform: translateX(-50%);
          width: 150px;
          height: 24px;
          background: #1f2937;
          border-bottom-left-radius: 18px;
          border-bottom-right-radius: 18px;
          z-index: 10;
        }

        .phone-screen {
          width: 100%;
          height: 100%;
          overflow: hidden;
          background: var(--bg-primary);
        }

        .phone-image {
          width: 100%;
          height: 100%;
          object-fit: contain; /* CRITICAL FIX: DO NOT COVER OR CROP ON LAPTOP */
          background-color: #0b1020;
          display: block;
        }

        .phone-home {
          position: absolute;
          bottom: 8px;
          left: 50%;
          transform: translateX(-50%);
          width: 110px;
          height: 4px;
          background: #374151;
          border-radius: 2px;
          z-index: 10;
        }

        /* Floating transformations */
        .floating-transformations {
          position: absolute;
          width: 100%;
          height: 100%;
          top: 0;
          left: 0;
          pointer-events: none;
        }

        .transformation-float {
          position: absolute;
          background: var(--glass-bg);
          border: 1px solid var(--glass-border);
          border-radius: var(--radius-lg);
          padding: 0.5rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          box-shadow: var(--shadow-lg);
          width: 110px;
          animation: pulse 3s infinite ease-in-out;
        }

        .transformation-float img {
          width: 100%;
          height: auto;
          border-radius: var(--radius-md);
        }

        .transformation-badge {
          background: var(--accent-blue);
          color: #ffffff;
          padding: 0.2rem 0.5rem;
          border-radius: var(--radius-full);
          font-size: 0.75rem;
          font-weight: 800;
          margin-top: 0.4rem;
        }

        .float-1 {
          bottom: 15%;
          left: 45%;
        }

        .float-2 {
          top: 15%;
          right: 5%;
        }

        @media (max-width: 991px) {
          .floating-transformations {
            display: none;
          }
        }

        /* About Section */
        .about-grid {
          display: grid;
          grid-template-columns: 1.2fr 1fr;
          gap: 4rem;
          align-items: center;
        }

        @media (max-width: 868px) {
          .about-grid {
            grid-template-columns: 1fr;
            gap: 2.5rem;
          }
        }

        .about-stats {
          display: flex;
          gap: 2.5rem;
          margin-top: 2.5rem;
        }

        .stat-item {
          display: flex;
          flex-direction: column;
        }

        .stat-number {
          font-size: 3rem;
          font-weight: 900;
          color: var(--accent-blue-light);
          line-height: 1;
        }

        .stat-number.stat-text {
          font-size: 1.35rem;
          line-height: 1.25;
          max-width: 16ch;
          min-height: 3rem;
          display: flex;
          align-items: flex-end;
        }

        .new-price { white-space: nowrap; }
        .new-price .currency { font-size: 0.55em; font-weight: 700; opacity: 0.8; }

        .stat-label {
          color: var(--text-muted);
          font-weight: 600;
          margin-top: 0.25rem;
        }

        .coach-carousel {
          position: relative;
          border-radius: var(--radius-lg);
          overflow: hidden;
          aspect-ratio: 4 / 5;
          border: 1px solid var(--border-light);
          box-shadow: var(--shadow-lg);
          background: var(--bg-surface-raised);
        }

        .carousel-track {
          width: 100%;
          height: 100%;
          position: relative;
        }

        .carousel-slide {
          position: absolute;
          inset: 0;
          opacity: 0;
          transition: opacity var(--transition-slow);
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .carousel-slide.active {
          opacity: 1;
          z-index: 10;
        }

        .carousel-slide img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        /* Certifications Grid */
        .certs-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 2rem;
        }

        .cert-card {
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-lg);
          padding: 2.5rem 2rem;
          text-align: center;
          transition: all var(--transition-fast);
        }

        .cert-card:hover {
          border-color: var(--border-accent);
          transform: translateY(-4px);
        }

        .cert-icon {
          color: var(--accent-blue-light);
          margin-bottom: 1.5rem;
          display: inline-flex;
          justify-content: center;
        }

        .cert-year {
          display: inline-block;
          margin-top: 1rem;
          font-size: 0.8rem;
          font-weight: 700;
          text-transform: uppercase;
          color: var(--text-muted);
          background: rgba(255, 255, 255, 0.03);
          padding: 0.25rem 0.75rem;
          border-radius: var(--radius-full);
        }

        /* Transformations grid */
        .transformations-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 2.5rem;
        }

        @media (max-width: 600px) {
          .transformations-grid {
            grid-template-columns: 1fr;
          }
        }

        .transformation-card-wrapper {
          border-radius: var(--radius-lg);
          overflow: hidden;
          border: 1px solid var(--border-light);
          box-shadow: var(--shadow-lg);
          aspect-ratio: 16 / 9;
        }

        .trans-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform var(--transition-slow);
        }

        .transformation-card-wrapper:hover .trans-img {
          transform: scale(1.05);
        }

        /* Skills grid */
        .skills-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 2rem;
        }

        .skill-card {
          background: var(--bg-surface-raised);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-lg);
          padding: 2.5rem 2rem;
          position: relative;
          overflow: hidden;
          transition: all var(--transition-fast);
        }

        .skill-card:hover {
          border-color: var(--border-accent);
          transform: translateY(-4px);
        }

        .skill-num {
          position: absolute;
          right: -15px;
          top: -20px;
          font-size: 6rem;
          font-weight: 900;
          color: rgba(255, 255, 255, 0.02);
          line-height: 1;
        }

        /* Plans pricing grid */
        .plans-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          gap: 2.5rem;
          align-items: stretch;
        }

        .plan-card {
          background: var(--bg-surface);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-lg);
          padding: 3rem 2rem;
          text-align: center;
          position: relative;
          display: flex;
          flex-direction: column;
          transition: all var(--transition-base);
        }

        .plan-card.featured {
          border-color: var(--accent-blue-light);
          background: linear-gradient(180deg, var(--bg-surface) 0%, rgba(37, 99, 235, 0.03) 100%);
          transform: scale(1.03);
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.35);
        }

        @media (max-width: 991px) {
          .plan-card.featured {
            transform: scale(1);
          }
        }

        .plan-badge {
          position: absolute;
          top: 20px;
          right: 20px;
          background: rgba(255, 255, 255, 0.04);
          color: var(--text-secondary);
          font-size: 0.75rem;
          font-weight: 800;
          padding: 0.35rem 0.85rem;
          border-radius: var(--radius-full);
          letter-spacing: 0.05em;
        }

        .plan-badge.featured-badge {
          background: var(--accent-blue);
          color: #ffffff;
        }

        .plan-title {
          font-size: 1.5rem;
          font-weight: 800;
          margin-top: 1rem;
          margin-bottom: 1.5rem;
        }

        .plan-pricing {
          margin-bottom: 2.5rem;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .old-price {
          text-decoration: line-through;
          color: var(--text-muted);
          font-weight: 500;
          font-size: 1rem;
          margin-bottom: 0.25rem;
        }

        .new-price {
          font-size: 2.75rem;
          font-weight: 900;
          color: var(--text-primary);
          line-height: 1;
        }

        .billing-period {
          color: var(--text-muted);
          font-size: 0.9rem;
          margin-top: 0.5rem;
          font-weight: 600;
        }

        .plan-features {
          list-style: none;
          padding: 0;
          margin: 0 0 3rem 0;
          text-align: left;
          display: flex;
          flex-direction: column;
          gap: 1rem;
          flex-grow: 1;
        }

        .plan-features li {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          color: var(--text-secondary);
          font-weight: 500;
          font-size: 0.95rem;
        }

        .check-icon {
          color: var(--accent-green);
          flex-shrink: 0;
        }

        /* Contact social links */
        .social-links {
          display: flex;
          justify-content: center;
          gap: 1.5rem;
          flex-wrap: wrap;
          margin-top: 2.5rem;
        }

        .social-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.8rem 2rem;
          border-radius: var(--radius-full);
          font-weight: 700;
          text-decoration: none;
          color: #ffffff;
          transition: all var(--transition-fast);
          border: 1px solid transparent;
        }

        .social-btn.facebook {
          background-color: #1877f2;
        }

        .social-btn.facebook:hover {
          background-color: #166fe5;
          transform: translateY(-2px);
        }

        .social-btn.whatsapp {
          background-color: #25d366;
        }

        .social-btn.whatsapp:hover {
          background-color: #20ba5a;
          transform: translateY(-2px);
        }

        .social-btn.instagram {
          background: linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%);
        }

        .social-btn.instagram:hover {
          opacity: 0.95;
          transform: translateY(-2px);
        }
      `}</style>
    </div>
  );
};

export default Home;
