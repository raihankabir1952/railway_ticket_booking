### IPN (Instant Payment Notification)

**কেন IPN প্রয়োজন?**

ধরো:

1. Passenger SSLCommerz দিয়ে payment করল।
2. Payment successful হলো।
3. কিন্তু payment-এর পর browser বন্ধ করে দিল।
4. Frontend-এর Success Callback execute হলো না।

**Solution:** IPN হলো server-to-server notification। Payment successful হলে SSLCommerz সরাসরি আমাদের backend-এ notification পাঠাতে পারে। ফলে browser বন্ধ থাকলেও backend payment status verify করে update করতে পারে।