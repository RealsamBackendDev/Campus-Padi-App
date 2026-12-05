const { toKobo } = require('../utils/money');

const PAYSTACK_BASE = 'https://api.paystack.co';

const paystackRequest = async (path, options = {}) => {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new Error('PAYSTACK_SECRET_KEY is not configured');

  const response = await fetch(`${PAYSTACK_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.status === false) {
    const message = data?.message || `Paystack request failed (${response.status})`;
    throw new Error(message);
  }
  return data;
};

exports.initializePayment = async (req, res) => {
  try {
    const { amount, purpose, resourceId, email } = req.body;
    const amountKobo = toKobo(amount);
    if (!amountKobo || amountKobo <= 0) {
      return res.status(400).json({ message: 'Amount must be a positive value in naira.' });
    }
    if (!purpose) {
      return res.status(400).json({ message: 'Purpose is required.' });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, email: true, phone: true },
    });

    const payerEmail = email || user.email || `${user.phone}@campuspadi.local`;

    const reference = `cp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    const payment = await prisma.payment.create({
      data: {
        userId: req.user.id,
        amount: amountKobo,
        purpose,
        resourceId: resourceId || null,
        reference,
        status: 'PENDING',
      },
    });

    const data = await paystackRequest('/transaction/initialize', {
      method: 'POST',
      body: JSON.stringify({
        email: payerEmail,
        amount: amountKobo,
        reference,
        metadata: { userId: req.user.id, purpose, resourceId },
      }),
    });

    res.status(201).json({
      message: 'Payment initialized',
      data: {
        payment,
        authorizationUrl: data.data.authorization_url,
        accessCode: data.data.access_code,
        reference: data.data.reference,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error initializing payment', error: error.message });
  }
};

exports.verifyPayment = async (req, res) => {
  try {
    const { reference } = req.params;

    const payment = await prisma.payment.findUnique({ where: { reference } });
    if (!payment) {
      return res.status(404).json({ message: 'Payment not found.' });
    }

    if (payment.userId !== req.user.id && req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ message: 'Not authorized to view this payment.' });
    }

    const data = await paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`, {
      method: 'GET',
    });

    const paystackStatus = data.data.status;
    const newStatus = paystackStatus === 'success' ? 'SUCCESS' : paystackStatus === 'failed' ? 'FAILED' : 'PENDING';

    const updated = await prisma.payment.update({
      where: { reference },
      data: { status: newStatus },
    });

    if (newStatus === 'SUCCESS') {
      await prisma.notification.create({
        data: {
          userId: payment.userId,
          title: 'Payment successful',
          message: `Your payment of ${payment.amount / 100} NGN for ${payment.purpose} was successful.`,
          type: 'payment',
        },
      }).catch(() => {});
    }

    res.json({
      message: 'Payment verified',
      data: { payment: updated, paystack: data.data },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error verifying payment', error: error.message });
  }
};

exports.webhook = async (req, res) => {
  try {
    const event = req.body;
    if (event?.event === 'charge.success') {
      const reference = event.data?.reference;
      if (reference) {
        const payment = await prisma.payment.findUnique({ where: { reference } });
        if (payment && payment.status !== 'SUCCESS') {
          await prisma.payment.update({ where: { reference }, data: { status: 'SUCCESS' } });
          await prisma.notification.create({
            data: {
              userId: payment.userId,
              title: 'Payment successful',
              message: `Your payment of ${payment.amount / 100} NGN for ${payment.purpose} was successful.`,
              type: 'payment',
            },
          }).catch(() => {});
        }
      }
    }
    res.sendStatus(200);
  } catch (error) {
    res.sendStatus(200);
  }
};

exports.listMyPayments = async (req, res) => {
  try {
    const payments = await prisma.payment.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ message: 'Payments retrieved', data: payments });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving payments', error: error.message });
  }
};
exports.initializeServicePayment = async (req, res) => {
  try {
    const { serviceRequestId } = req.body;
    const userId = req.user.id;

    const request = await prisma.serviceRequest.findUnique({
      where: { id: serviceRequestId },
      include: { student: true },
    });

    if (!request || request.studentId !== userId) {
      return res.status(404).json({ message: 'Request not found.' });
    }
    if (request.status !== 'COMPLETED') {
      return res.status(400).json({ message: 'You can only pay for completed jobs.' });
    }
    if (request.paid) {
      return res.status(400).json({ message: 'This job has already been paid for.' });
    }
    if (!request.priceApproved) {
      return res.status(400).json({ message: 'The quoted price has not been approved yet.' });
    }
    if (!request.price || request.price <= 0) {
      return res.status(400).json({ message: 'No price set for this job.' });
    }

    const email = request.student.email || `${request.student.phone}@campuspadi.ng`;

    const response = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        amount: request.price,
        reference: `CP-${request.id}-${Date.now()}`,
        metadata: { serviceRequestId: request.id, studentId: userId },
        callback_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/payment/callback`,
      }),
    });

    const data = await response.json();
    if (!data.status) {
      return res.status(400).json({ message: data.message || 'Payment initialization failed' });
    }

    res.status(200).json({
      message: 'Payment initialized',
      authorizationUrl: data.data.authorization_url,
      reference: data.data.reference,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error initializing payment', error: error.message });
  }
};

exports.verifyServicePayment = async (req, res) => {
  try {
    const { reference } = req.params;
    const userId = req.user.id;

    const response = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
      headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
    });
    const data = await response.json();

    if (!data.status || data.data.status !== 'success') {
      return res.status(400).json({ message: 'Payment not confirmed. Try again.' });
    }

    const serviceRequestId = data.data.metadata?.serviceRequestId;
    const request = await prisma.serviceRequest.findUnique({ where: { id: serviceRequestId } });
    if (!request || request.studentId !== userId) {
      return res.status(403).json({ message: 'Request not found.' });
    }

    await prisma.serviceRequest.update({
      where: { id: serviceRequestId },
      data: { paid: true, paymentReference: reference },
    });

    res.status(200).json({ message: 'Payment confirmed', paid: true });
  } catch (error) {
    res.status(500).json({ message: 'Error verifying payment', error: error.message });
  }
};
