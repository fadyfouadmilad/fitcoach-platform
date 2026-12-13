/**
 * Unified REST API Response Formatter with bilingual (EN/AR) translation support.
 */

const translations = {
  // Auth
  'registration successful': 'تم التسجيل بنجاح',
  'registration failed': 'فشل في التسجيل',
  'login successful': 'تم تسجيل الدخول بنجاح',
  'login failed': 'فشل في تسجيل الدخول',
  'logged out successfully': 'تم تسجيل الخروج بنجاح',
  'logout session clearing failed': 'فشل في إنهاء جلسة تسجيل الخروج',
  'current user profile retrieved': 'تم استرجاع الملف الشخصي للمستخدم الحالي',
  'failed to get profile': 'فشل في جلب الملف الشخصي',
  'email verified successfully': 'تم تفعيل البريد الإلكتروني بنجاح',
  'verification failed': 'فشل في التفعيل',
  'not authenticated': 'غير مصرح، من فضلك سجل دخولك أولاً',
  'unauthorized': 'غير مصرح ليك بالدخول',
  'not allowed': 'غير مسموح',
  'user not found': 'المستخدم مش موجود',
  'email already registered. please log in or use a different email.': 'البريد الإلكتروني ده متسجل قبل كده. من فضلك سجل دخولك أو استخدم بريد تاني.',
  'invalid email or password': 'البريد الإلكتروني أو الباسورد غلط',
  'please verify your email first. check your inbox for the verification link.': 'من فضلك فعل بريدك الأول. شيك على صندوق الوارد عشان تلاقي لينك التفعيل.',
  'jwt_secret not configured.': 'مفتاح الأمان JWT_SECRET مش متفعل في السيرفر.',
  'invalid or expired verification token': 'كود التفعيل غلط أو انتهت صلاحيته',
  'verification token has expired. please register again.': 'كود التفعيل انتهت صلاحيته. من فضلك سجل من تاني.',
  
  // Workouts
  'workout plan retrieved successfully': 'تم استرجاع خطة التمرين بنجاح',
  'failed to retrieve workout plan': 'مش قادرين نسترجع خطة التمرين',
  'exercise marked as completed': 'تم تعليم التمرين كـ مكتمل',
  'failed to complete exercise': 'فشل في تعليم التمرين كمكتمل',
  'workout session completion logged successfully': 'تم تسجيل اكتمال الحصة التدريبية بنجاح',
  'failed to log workout session completion': 'فشل في تسجيل اكتمال الحصة التدريبية',
  'workout history retrieved successfully': 'تم استرجاع تاريخ التمارين بنجاح',
  'failed to fetch workout history': 'فشل في جلب سجل التمارين',
  'client workouts list retrieved successfully': 'تم استرجاع قائمة تمارين المشترك بنجاح',
  'failed to fetch client workouts': 'فشل في جلب تمارين المشترك',
  'workout plan created and assigned successfully': 'تم إنشاء وتعيين خطة التمرين بنجاح',
  'failed to assign workout plan': 'فشل في تعيين خطة التمرين',
  'access denied to this exercise': 'غير مسموح ليك تدخل التمرين ده',
  'client does not have an active subscription': 'المشترك ده معندوش اشتراك ساري',

  // Diets & Nutrition
  'diet plan retrieved successfully': 'تم استرجاع خطة الدايت بنجاح',
  'failed to retrieve diet plan': 'فشل في جلب خطة الدايت',
  'client diet plan retrieved successfully': 'تم استرجاع خطة دايت المشترك بنجاح',
  'failed to fetch client diet plan': 'فشل في جلب خطة دايت المشترك',
  'diet plan assigned successfully': 'تم تعيين خطة الدايت بنجاح',
  'failed to assign diet plan': 'فشل في تعيين خطة الدايت',
  'meal replacements generated successfully': 'تم إنشاء بدائل الوجبة بنجاح',
  'failed to generate replacements': 'فشل في إنشاء بدائل الوجبة',
  'single substitute calculated successfully': 'تم حساب البديل بنجاح',
  'failed to calculate substitute': 'فشل في حساب البديل',
  'meal saved to favorites': 'تم حفظ الوجبة في المفضلة',
  'failed to save favorite meal': 'فشل في حفظ الوجبة في المفضلة',
  'favorite meals retrieved successfully': 'تم استرجاع الوجبات المفضلة بنجاح',
  'failed to retrieve favorite meals': 'فشل في جلب الوجبات المفضلة',
  'favorite meal deleted successfully': 'تم حذف الوجبة المفضلة بنجاح',
  'failed to delete favorite meal': 'فشل في حذف الوجبة المفضلة',
  'replacement history retrieved successfully': 'تم استرجاع سجل البدائل بنجاح',
  'failed to retrieve replacement history': 'فشل في جلب سجل البدائل',
  'could not resolve target macros.': 'مش قادرين نحسب الماكروز المستهدفة.',
  'ingredient not recognized': 'المكون ده مش معروف لينا في قاعدة البيانات',
  'ingredient not recognized in local database.': 'المكون ده مش معروف لينا في قاعدة البيانات المحلية.',
  'favorite meal not found': 'الوجبة المفضلة دي مش موجودة',

  // Progress & Profile
  'weight history retrieved successfully': 'تم استرجاع سجل الوزن بنجاح',
  'failed to retrieve weight history': 'فشل في جلب سجل الوزن',
  'weight logged successfully': 'تم تسجيل الوزن بنجاح',
  'failed to log weight': 'فشل في تسجيل الوزن',
  'client profile retrieved successfully': 'تم استرجاع الملف الشخصي للمشترك بنجاح',
  'failed to retrieve profile': 'فشل في استرجاع الملف الشخصي',
  'client profile updated successfully': 'تم تحديث الملف الشخصي للمشترك بنجاح',
  'failed to update profile': 'فشل في تحديث الملف الشخصي',
  'clients list retrieved successfully': 'تم استرجاع قائمة المشتركين بنجاح',
  'failed to retrieve clients list': 'فشل في جلب قائمة المشتركين',
  'client details retrieved successfully': 'تم استرجاع تفاصيل المشترك بنجاح',
  'failed to retrieve client details': 'فشل في جلب تفاصيل المشترك',
  'coach account deactivated successfully': 'تم إيقاف حساب الكوتش بنجاح',
  'failed to deactivate account': 'فشل في إيقاف الحساب',
  'client not found': 'المشترك مش موجود',
  'client profile not found': 'الملف الشخصي للمشترك مش موجود',
  'email does not match your account': 'البريد الإلكتروني مش متطابق مع حسابك',

  // Videos
  'video uploaded successfully': 'تم رفع الفيديو بنجاح',
  'no file uploaded': 'مفيش ملف اترفع',
  'missing metadata (clientid)': 'بيانات التعريف ناقصة (كود المشترك)',
  'failed to upload video': 'فشل في رفع الفيديو',
  'no images found (empty gallery)': 'مفيش صور في المعرض حالياً',
  'gallery images retrieved successfully': 'تم استرجاع صور المعرض بنجاح',
  'failed to retrieve gallery images': 'فشل في جلب صور المعرض',

  // Subscriptions
  'client subscription updated successfully': 'تم تحديث اشتراك المشترك بنجاح',
  'failed to update subscription': 'فشل في تحديث الاشتراك',

  // Notifications
  'notifications retrieved successfully': 'تم استرجاع الإشعارات بنجاح',
  'failed to fetch notifications': 'فشل في جلب الإشعارات',
  'notification marked as read': 'تم تعليم الإشعار كمقروء',
  'notification not found or access denied': 'الإشعار مش موجود أو مفيش صلاحية توصله',
  'failed to update notification': 'فشل في تحديث الإشعار',

  // AI & Whatsapp & general
  'failed to send whatsapp otp': 'فشل في إرسال كود تفعيل الواتساب',
  'failed to send whatsapp message': 'فشل في إرسال رسالة الواتساب',
  'failed to generate recipe. please try again.': 'فشل في إنشاء الوصفة. حاول تاني من فضلك.',
  'failed to generate alternative ingredients. please try again.': 'فشل في إنشاء مكونات بديلة. حاول تاني من فضلك.',
  'failed to generate workout advice. please try again.': 'فشل في إنشاء نصيحة التمرين. حاول تاني من فضلك.',
  'an error occurred': 'حصل خطأ غير متوقع',
  'server error': 'مشكلة في السيرفر'
};

const translateMessage = (res, message) => {
  if (!message || typeof message !== 'string') return message;
  
  // Retrieve request object bound to Express response
  const req = res?.req;
  const lang = req?.headers?.['accept-language'] || req?.headers?.['x-language'] || '';
  
  if (lang.toLowerCase().startsWith('ar')) {
    const cleanMsg = message.trim().toLowerCase();
    
    // 1. Exact match
    if (translations[cleanMsg]) {
      return translations[cleanMsg];
    }
    
    // 2. Substring/prefix match
    for (const key of Object.keys(translations)) {
      if (cleanMsg.startsWith(key)) {
        return translations[key];
      }
    }
  }
  return message;
};

const sendSuccess = (res, data = null, message = '', statusCode = 200) => {
  const translatedMessage = translateMessage(res, message);
  return res.status(statusCode).json({
    success: true,
    message: translatedMessage,
    data
  });
};

const sendError = (res, message = 'An error occurred', statusCode = 500) => {
  const translatedMessage = translateMessage(res, message);
  return res.status(statusCode).json({
    success: false,
    message: translatedMessage,
    data: null
  });
};

module.exports = {
  sendSuccess,
  sendError,
  translateMessage
};
