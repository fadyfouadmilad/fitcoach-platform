/**
 * Seeds default CMS content (homepage, coach info, plans, testimonials...)
 * into empty CMS tables. Safe to run repeatedly.
 */
const runCmsMigrations = async (pool) => {
  try {
    // Tables are created by database/schema.sql (npm run db:init).
    // This module only seeds default website content into empty tables.

    // Seed default homepage settings if table is empty
    const checkHome = await pool.query('SELECT COUNT(*) AS count FROM cms_homepage_settings');
    if (parseInt(checkHome.rows[0].count) === 0) {
      await pool.query(`
        INSERT INTO cms_homepage_settings (
          hero_title_en, hero_title_ar,
          hero_subtitle_en, hero_subtitle_ar,
          hero_description_en, hero_description_ar,
          hero_button_text_en, hero_button_text_ar,
          about_title_en, about_title_ar,
          about_text1_en, about_text1_ar,
          about_text2_en, about_text2_ar,
          about_text3_en, about_text3_ar,
          experience_years, certified_label_en, certified_label_ar,
          cta_title_en, cta_title_ar,
          cta_subtitle_en, cta_subtitle_ar,
          cta_button_text_en, cta_button_text_ar,
          footer_text_en, footer_text_ar,
          contact_email, contact_phone, contact_whatsapp,
          facebook_link, instagram_link, tiktok_link, youtube_link
        ) VALUES (
          'ELITE PERSONAL TRAINING & NUTRITION COACHING', 'التدريب الشخصي والنظام الغذائي الاحترافي',
          'Transform your physique with custom programming designed specifically for your goals.', 'غير جسدك مع خطط مخصصة صُممت خصيصاً لأهدافك الرياضية.',
          'Get full access to personalized workouts, macro-targeted meal planning, weekly coaching check-ins, and direct WhatsApp support.', 'احصل على وصول كامل للتمارين المخصصة، وتخطيط الوجبات المحددة بالماكروز، ومتابعة أسبوعية، ودعم مباشر عبر الواتساب.',
          'SUBSCRIBE NOW', 'اشترك الآن',
          'ABOUT COACH AHMED', 'عن الكابتن أحمد',
          'I specialize in transforming body composition (fat loss, muscle gain, body recomposition) through evidence-based workout programming and sustainable nutrition structures.', 'متخصص في تغيير تكوين الجسم (خسارة الدهون، بناء العضلات، وإعادة تشكيل الجسم) من خلال برامج التمارين الرياضية القائمة على الأدلة وهياكل التغذية المستدامة.',
          'Every client gets full access to their private dashboard, personalized diet macros, responsive workout schedules with HD execution videos, and interactive checks.', 'يحصل كل عميل على وصول كامل إلى لوحة التحكم الخاصة به، والماكروز الغذائية المخصصة، وجداول التمارين الرياضية سريعة الاستجابة مع فيديوهات عالية الدقة، والمتابعة التفاعلية.',
          'My mission is to equip you with the knowledge and consistency required to build your dream physique and sustain it for life.', 'مهمتي هي تزويدك بالمعرفة والاستمرارية المطلوبة لبناء جسد أحلامك والحفاظ عليه مدى الحياة.',
          7, 'Certified Personal Trainer', 'مدرب شخصي معتمد',
          'READY TO START YOUR TRANSFORMATION?', 'هل أنت مستعد لبدء التغيير؟',
          'Get in touch today or choose your subscription plan to lock in elite coaching slots.', 'تواصل معي اليوم أو اختر خطة الاشتراك الخاصة بك لبدء رحلتك التدريبية.',
          'GET STARTED', 'ابدأ الآن',
          '© 2026 Captain Ahmed Eishi. All Rights Reserved.', 'جميع الحقوق محفوظة © 2026 كابتن أحمد عيشي.',
          'ahmed@fitness-coach.com', '+201149574125', '201149574125',
          'https://www.facebook.com/ahmed.hashem.214180/', 'https://www.instagram.com/ahmedd_hasheem',
          'https://www.tiktok.com', 'https://www.youtube.com'
        );
      `);
    }

    // Seed default coach info if empty
    const checkCoach = await pool.query('SELECT COUNT(*) AS count FROM cms_coach_info');
    if (parseInt(checkCoach.rows[0].count) === 0) {
      await pool.query(`
        INSERT INTO cms_coach_info (
          profile_image, cover_image,
          bio_en, bio_ar,
          experience_en, experience_ar,
          certificates
        ) VALUES (
          '/static/images/captain/gray image .jpeg', '/static/images/captain/gray image .jpeg',
          'Professional fitness coach and certified personal trainer dedicated to maximizing client performance and optimizing body composition.',
          'مدرب لياقة بدنية محترف ومدرب شخصي معتمد مكرس لزيادة أداء العملاء وتحسين تكوين أجسامهم.',
          '7+ Years of Elite Personal Training and Nutrition Coaching',
          'أكثر من 7 سنوات من التدريب الشخصي النخبة وكوتشينج التغذية',
          '[
            {"title_en": "NASM CPT", "title_ar": "NASM مدرب شخصي معتمد", "year": "2020"},
            {"title_en": "NASM Sports Nutrition Coach", "title_ar": "NASM كوتش تغذية رياضية", "year": "2021"}
          ]'
        );
      `);
    }

    // Seed default settings if empty
    const checkSettings = await pool.query('SELECT COUNT(*) AS count FROM cms_settings');
    if (parseInt(checkSettings.rows[0].count) === 0) {
      await pool.query(`
        INSERT INTO cms_settings (\`key\`, value) VALUES
        ('currency', 'EGP'),
        ('global_offer_text_en', 'Limited Time Discount Applied'),
        ('global_offer_text_ar', 'تم تطبيق خصم لفترة محدودة');
      `);
    }

    // Seed default subscriptions if empty
    const checkSubs = await pool.query('SELECT COUNT(*) AS count FROM cms_subscriptions');
    if (parseInt(checkSubs.rows[0].count) === 0) {
      const sub1 = await pool.query(`
        INSERT INTO cms_subscriptions (
          name_en, name_ar, price, discount, duration_months,
          description_en, description_ar, button_text_en, button_text_ar,
          badge_en, badge_ar, popular_label_en, popular_label_ar, color_theme, display_order
        ) VALUES (
          '1 Month Plan', 'خطة الشهر الواحد', 2000, 1000, 1,
          'Perfect to kickstart your training and learn the fundamentals.', 'مثالية لبدء تدريبك وتعلم الأساسيات.',
          'SUBSCRIBE NOW', 'اشترك الآن',
          'Save 50%', 'وفر 50%', '', '', 'blue', 1
        ) RETURNING id
      `);

      const sub2 = await pool.query(`
        INSERT INTO cms_subscriptions (
          name_en, name_ar, price, discount, duration_months,
          description_en, description_ar, button_text_en, button_text_ar,
          badge_en, badge_ar, popular_label_en, popular_label_ar, color_theme, display_order
        ) VALUES (
          '2 Months Plan', 'خطة الشهرين', 3000, 1500, 2,
          'Highly recommended to experience real structural changes.', 'موصى به بشدة للحصول على نتائج ملحوظة وتغييرات هيكلية.',
          'SUBSCRIBE NOW', 'اشترك الآن',
          'Featured', 'موصى به', 'POPULAR', 'الأكثر طلباً', 'gold', 2
        ) RETURNING id
      `);

      const sub3 = await pool.query(`
        INSERT INTO cms_subscriptions (
          name_en, name_ar, price, discount, duration_months,
          description_en, description_ar, button_text_en, button_text_ar,
          badge_en, badge_ar, popular_label_en, popular_label_ar, color_theme, display_order
        ) VALUES (
          '3 Months Plan', 'خطة الـ 3 أشهر', 4000, 2000, 3,
          'Full physique recomposition and lifestyle coaching.', 'إعادة تشكيل كامل للجسم والتدريب على نمط الحياة الصحي.',
          'SUBSCRIBE NOW', 'اشترك الآن',
          'Best Value', 'أفضل قيمة', '', '', 'green', 3
        ) RETURNING id
      `);

      const sub1Id = sub1.rows[0].id;
      await pool.query(`
        INSERT INTO cms_services (subscription_id, title_en, title_ar, display_order) VALUES
        (${sub1Id}, 'Personalized Workout Plan', 'خطة تدريبية مخصصة', 1),
        (${sub1Id}, 'Nutrition Plan & Macros', 'خطة تغذية وحساب الماكروز', 2),
        (${sub1Id}, 'Weekly Follow-ups', 'متابعة أسبوعية', 3),
        (${sub1Id}, 'Daily WhatsApp Support', 'دعم يومي عبر الواتساب', 4)
      `);

      const sub2Id = sub2.rows[0].id;
      await pool.query(`
        INSERT INTO cms_services (subscription_id, title_en, title_ar, display_order) VALUES
        (${sub2Id}, 'All Monthly Features Included', 'تشمل جميع مزايا الباقة الشهرية', 1),
        (${sub2Id}, 'Body Measurements Tracking', 'متابعة قياسات الجسم', 2),
        (${sub2Id}, 'Bi-Weekly Progress Adjustments', 'تعديل الخطة كل أسبوعين', 3),
        (${sub2Id}, 'Custom Diets & AI Generator Access', 'أنظمة مخصصة والوصول لمولد الوجبات بالذكاء الاصطناعي', 4)
      `);

      const sub3Id = sub3.rows[0].id;
      await pool.query(`
        INSERT INTO cms_services (subscription_id, title_en, title_ar, display_order) VALUES
        (${sub3Id}, 'All 2-Month Features Included', 'تشمل جميع مزايا باقة الشهرين', 1),
        (${sub3Id}, 'Detailed Transformation Photo Logs', 'تسجيل مفصل لصور التحول', 2),
        (${sub3Id}, 'Video Consultations', 'استشارات بالفيديو مع الكابتن', 3),
        (${sub3Id}, 'Lifestyle & Habit Coaching', 'كوتشينج نمط الحياة والعادات الصحية', 4)
      `);
    }

    // Seed default transformations if empty
    const checkTrans = await pool.query('SELECT COUNT(*) AS count FROM cms_transformations');
    if (parseInt(checkTrans.rows[0].count) === 0) {
      await pool.query(`
        INSERT INTO cms_transformations (
          before_image, after_image, title_en, title_ar,
          description_en, description_ar, client_first_name,
          duration_weeks, weight_metric, category, display_order
        ) VALUES (
          '/static/images/transformations/trans 1.png', '/static/images/transformations/trans 1.png',
          'Fat Loss Journey', 'رحلة خسارة الدهون والوزن',
          'Amazing transformation showing massive fat loss and improved core conditioning.', 'تحول مذهل يظهر خسارة هائلة في الدهون وتحديد عضلات البطن.',
          'Ahmed', 12, '-15kg', 'Fat Loss', 1
        ), (
          '/static/images/transformations/trans 2.png', '/static/images/transformations/trans 2.png',
          'Muscle Gain Transformation', 'تحول بناء العضلات',
          'Incredible muscle gain recomp program building a strong athletic posture.', 'تحول لا يصدق في بناء العضلات وزيادة الكتلة العضلية النظيفة.',
          'Mostafa', 16, '+5kg', 'Muscle Gain', 2
        );
      `);
    }

    // Seed default testimonials if empty
    const checkTestimonials = await pool.query('SELECT COUNT(*) AS count FROM cms_testimonials');
    if (parseInt(checkTestimonials.rows[0].count) === 0) {
      await pool.query(`
        INSERT INTO cms_testimonials (
          client_name_en, client_name_ar, client_image, rating,
          transformation_text_en, transformation_text_ar,
          review_en, review_ar, display_order
        ) VALUES (
          'Ahmed Ali', 'أحمد علي', '/static/images/transformations/trans 1.png', 5,
          'Lost 15kg of Pure Fat', 'خسر 15 كجم من الدهون الصافية',
          'Coach Ahmed completely changed my view on nutrition. The plans were customized to my daily work hours and I never felt starved!',
          'الكابتن أحمد غير نظرتي تماماً للتغذية. كانت الخطط مخصصة لساعات عملي اليومية ولم أشعر بالجوع أبداً!', 1
        ), (
          'Mostafa Kamel', 'مصطفى كامل', '/static/images/transformations/trans 2.png', 5,
          'Gained 5kg of Muscle', 'كسب 5 كجم من العضلات الصافية',
          'Best online coaching experience ever. The workout program was structured perfectly and the whatsapp follow up was extremely professional.',
          'أفضل تجربة كوتشينج عبر الإنترنت على الإطلاق. كان برنامج التمرين مهيكلاً بشكل ممتاز وكانت المتابعة عبر الواتساب احترافية للغاية.', 2
        );
      `);
    }

    console.log('✅ CMS content seeding completed successfully!');
  } catch (err) {
    console.error('❌ CMS Database Migration Error:', err.message);
  }
};

module.exports = { runCmsMigrations };
