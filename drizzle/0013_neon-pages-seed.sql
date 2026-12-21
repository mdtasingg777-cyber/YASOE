-- Move editable client-care copy into Neon instead of serving a code fallback.
INSERT INTO "pages" ("slug", "title", "content", "content_bn", "published") VALUES
  ('about-us', 'About YASOÉ', 'YASOÉ is a contemporary fashion and lifestyle label based in Dhaka, Bangladesh.

A New Perspective on Fashion.

Where Timeless Luxury Meets Modern Sophistication.', 'YASOÉ ঢাকাভিত্তিক একটি সমসাময়িক ফ্যাশন ও লাইফস্টাইল ব্র্যান্ড।

ফ্যাশনে এক নতুন দৃষ্টিভঙ্গি।', true),
  ('contact', 'Contact YASOÉ', 'We would love to hear from you.

Phone: 01353-257975
WhatsApp: +880 1353-257975
Email: yasoedesign91@gmail.com
Address: Ananda Nagar, Merul, Badda, Dhaka-1212, Bangladesh.

For order enquiries, please contact us on WhatsApp. An order request is only confirmed after our team communicates with you.', 'আমরা আপনার কথা শুনতে আগ্রহী।

ফোন: 01353-257975
WhatsApp: +880 1353-257975
ইমেইল: yasoedesign91@gmail.com
ঠিকানা: আনন্দ নগর, মেরুল, বাড্ডা, ঢাকা-১২১২, বাংলাদেশ।

অর্ডার সংক্রান্ত তথ্যের জন্য WhatsApp-এ যোগাযোগ করুন। আমাদের টিমের সঙ্গে কথা বলার পরই অর্ডার নিশ্চিত হবে।', true),
  ('privacy-policy', 'Privacy Policy', 'YASOÉ collects only the contact and delivery information you choose to provide when requesting an order. We use it to respond to your request, coordinate delivery and maintain order records. We do not request passwords, one-time passcodes, card details or mobile banking PINs.

Your order request is stored securely for customer service and record keeping. Access is limited to authorised store staff. Contact us to request access, correction or deletion, subject to applicable record-keeping obligations.

By submitting checkout details, you consent to their use for the purposes above. Do not submit information about another person without their permission. This policy is an editable starting point; the owner should review it against current Bangladesh law and actual operational practices before launch.', 'অর্ডার অনুরোধের সময় আপনি যে যোগাযোগ ও ডেলিভারি তথ্য দেন, YASOÉ তা অর্ডার সংক্রান্ত যোগাযোগ ও ডেলিভারি সমন্বয়ের জন্য ব্যবহার করে। আমরা পাসওয়ার্ড, এককালীন কোড, কার্ডের তথ্য বা মোবাইল ব্যাংকিং PIN চাই না।

আপনার তথ্য নিরাপদে সংরক্ষণ করা হয় এবং কেবল অনুমোদিত স্টোর কর্মীরা ব্যবহার করতে পারেন। প্রযোজ্য নথি সংরক্ষণের নিয়মের মধ্যে থেকে তথ্য দেখা, সংশোধন বা মুছে ফেলার অনুরোধ করতে আমাদের সাথে যোগাযোগ করুন।

এই নীতিমালা প্রাথমিক খসড়া; প্রকাশের আগে মালিকের বর্তমান আইন ও বাস্তব কার্যক্রম অনুযায়ী পর্যালোচনা করা উচিত।', true),
  ('terms-and-conditions', 'Terms & Conditions', 'Submitting an order request does not create a confirmed sale. Your request remains pending until YASOÉ contacts you on WhatsApp and you agree on availability, delivery charge, delivery timing and payment arrangements. No payment is taken through this website. Never share an OTP, password or banking PIN.

Prices shown are in Bangladeshi taka. Product availability and final delivery details are confirmed personally before an order is accepted. The owner should review and update these terms before publication.', 'ওয়েবসাইটে অর্ডার অনুরোধ জমা দিলেই বিক্রয় নিশ্চিত হয় না। পণ্যের প্রাপ্যতা, ডেলিভারি চার্জ, সময় এবং পেমেন্টের ব্যবস্থা সম্পর্কে WhatsApp-এ YASOÉ-এর সাথে কথা বলার পর অনুরোধটি নিশ্চিত হবে। এই ওয়েবসাইটে কোনো পেমেন্ট নেওয়া হয় না। কখনো OTP, পাসওয়ার্ড বা ব্যাংকিং PIN শেয়ার করবেন না।

সব মূল্য বাংলাদেশি টাকায় দেখানো হয়। অর্ডার গ্রহণের আগে পণ্যের প্রাপ্যতা ও ডেলিভারি তথ্য ব্যক্তিগতভাবে নিশ্চিত করা হবে।', true),
  ('delivery-policy', 'Delivery Policy', 'Delivery areas, expected timing and charges are confirmed with you on WhatsApp before an order is confirmed. Delivery charges may depend on the delivery district and are only final once agreed. Any delivery commitment must follow applicable Bangladesh requirements. Please contact YASOÉ with your district and area for the latest delivery information.', 'অর্ডার নিশ্চিত করার আগে WhatsApp-এ ডেলিভারি এলাকা, সম্ভাব্য সময় এবং চার্জ আপনার সাথে নিশ্চিত করা হবে। ডেলিভারি চার্জ এলাকা অনুযায়ী ভিন্ন হতে পারে এবং সম্মতি না হওয়া পর্যন্ত চূড়ান্ত নয়। প্রযোজ্য বাংলাদেশি নিয়ম অনুযায়ী ডেলিভারি প্রতিশ্রুতি দেওয়া হবে। সর্বশেষ তথ্যের জন্য আপনার জেলা ও এলাকা জানিয়ে YASOÉ-এর সাথে যোগাযোগ করুন।', true),
  ('return-policy', 'Return Policy', 'Please contact YASOÉ as soon as possible if an item arrives damaged or differs from the order confirmed with our team. Return eligibility, condition requirements and timelines are assessed case by case and will be clearly agreed before an order is confirmed. This editable starter policy should be reviewed by the owner before launch.', 'পণ্য ক্ষতিগ্রস্ত অবস্থায় এলে বা নিশ্চিত অর্ডারের সাথে না মিললে দ্রুত YASOÉ-এর সাথে যোগাযোগ করুন। ফেরত দেওয়ার যোগ্যতা, পণ্যের অবস্থা ও সময়সীমা প্রতিটি ক্ষেত্রে যাচাই করে অর্ডার নিশ্চিতের আগে স্পষ্টভাবে জানানো হবে। প্রকাশের আগে মালিকের এই খসড়া নীতিমালা পর্যালোচনা করা উচিত।', true),
  ('exchange-policy', 'Exchange Policy', 'For exchange enquiries, please contact YASOÉ on WhatsApp with your order reference. Eligibility, available alternatives, item condition requirements and any applicable delivery arrangements will be confirmed with you before we proceed. The owner should set the final exchange terms based on actual operations and applicable consumer requirements.', 'পণ্য পরিবর্তনের জন্য অর্ডার রেফারেন্সসহ WhatsApp-এ YASOÉ-এর সাথে যোগাযোগ করুন। যোগ্যতা, বিকল্প পণ্য, পণ্যের অবস্থা ও ডেলিভারি ব্যবস্থা এগোনোর আগে নিশ্চিত করা হবে। বাস্তব কার্যক্রম ও প্রযোজ্য ভোক্তা অধিকারের নিয়ম অনুসারে চূড়ান্ত শর্ত মালিক নির্ধারণ করবেন।', true),
  ('refund-policy', 'Refund Policy', 'If a refund is applicable, YASOÉ will confirm the amount, process and expected timing with you directly. No payment is collected through this website. Any refunds for payments made through an agreed channel will be handled in accordance with applicable Bangladesh requirements. Contact us with your order reference for assistance.', 'রিফান্ড প্রযোজ্য হলে YASOÉ সরাসরি আপনার সাথে পরিমাণ, প্রক্রিয়া ও সম্ভাব্য সময় নিশ্চিত করবে। এই ওয়েবসাইটে কোনো পেমেন্ট নেওয়া হয় না। সম্মত পেমেন্ট পদ্ধতিতে করা অর্থের রিফান্ড প্রযোজ্য বাংলাদেশি নিয়ম অনুসারে পরিচালিত হবে। সহায়তার জন্য অর্ডার রেফারেন্সসহ যোগাযোগ করুন।', true),
  ('cancellation-policy', 'Cancellation Policy', 'Order requests remain unconfirmed until our team communicates with you. Contact us promptly on WhatsApp if you wish to cancel or change a request. Once an order is confirmed or handed to a delivery service, options will be discussed according to the order stage and applicable requirements.', 'আমাদের টিম যোগাযোগ না করা পর্যন্ত অর্ডার অনুরোধ নিশ্চিত নয়। অনুরোধ বাতিল বা পরিবর্তন করতে চাইলে দ্রুত WhatsApp-এ যোগাযোগ করুন। অর্ডার নিশ্চিত বা ডেলিভারি সার্ভিসে হস্তান্তরের পর করণীয় অর্ডারের অবস্থা ও প্রযোজ্য নিয়ম অনুযায়ী আলোচনা করা হবে।', true),
  ('size-guide', 'Size Guide', 'Size availability and any measurements are shown on each product page only when verified and supplied by YASOÉ. If a product has no measurements listed, please ask our team before ordering. Our team can help you choose a size based on the measurements available.', 'যাচাইকৃত মাপ ও সাইজের তথ্য থাকলে প্রতিটি পণ্যের পাতায় দেখানো হবে। কোনো পণ্যের মাপ না থাকলে অর্ডারের আগে আমাদের টিমকে জিজ্ঞাসা করুন। উপলব্ধ তথ্য অনুযায়ী সাইজ বেছে নিতে টিম সাহায্য করতে পারে।', true),
  ('frequently-asked-questions', 'Frequently Asked Questions', 'How do I place an order? Add a piece to your bag and submit your contact and delivery details. Then open the pre-filled WhatsApp message and press Send.

Is my order confirmed when I submit checkout? No. It is a saved order request pending WhatsApp confirmation by our team.

Do I pay online? No. This website does not collect payment details. Payment arrangements are discussed directly through WhatsApp.

How much is delivery? Delivery charge and timing depend on your area and are confirmed by the team before the order is accepted.', 'অর্ডার কীভাবে করব? পণ্য ব্যাগে যোগ করে যোগাযোগ ও ডেলিভারির তথ্য দিন। এরপর WhatsApp-এর পূর্বলিখিত বার্তাটি খুলে Send চাপুন।

চেকআউট জমা দিলেই কি অর্ডার নিশ্চিত? না। এটি WhatsApp-এ টিমের নিশ্চিতকরণের অপেক্ষায় থাকা অনুরোধ।

অনলাইনে পেমেন্ট করতে হবে? না। ওয়েবসাইটে পেমেন্ট তথ্য নেওয়া হয় না। পেমেন্টের ব্যবস্থা WhatsApp-এ আলোচনা হয়।', true)
ON CONFLICT ("slug") DO NOTHING;
