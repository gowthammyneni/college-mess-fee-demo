/**
 * Deterministic 500-student dataset generator and billing months configuration
 * for the College Mess Fee Management System.
 */
(function (global) {
  const BILLING_MONTHS = [
    { key: '2026-07', label: 'July 2026', standardFee: 3800 },
    { key: '2026-08', label: 'August 2026', standardFee: 3800 },
    { key: '2026-09', label: 'September 2026', standardFee: 3800 },
    { key: '2026-10', label: 'October 2026', standardFee: 3900 },
    { key: '2026-11', label: 'November 2026', standardFee: 3900 },
    { key: '2026-12', label: 'December 2026', standardFee: 4000 }
  ];

  const FIRST_NAMES = [
    'Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Sai', 'Reyansh', 'Ayaan', 'Krishna', 'Ishaan',
    'Ananya', 'Diya', 'Saanvi', 'Aadhya', 'Kiara', 'Myra', 'Pari', 'Navya', 'Riya', 'Ira',
    'Rohan', 'Kabir', 'Karan', 'Siddharth', 'Nikhil', 'Pranav', 'Harsh', 'Yash', 'Tanmay', 'Dev',
    'Sneha', 'Pooja', 'Neha', 'Kavya', 'Shreya', 'Meera', 'Tanya', 'Aditi', 'Nandini', 'Simran',
    'Manav', 'Varun', 'Gaurav', 'Abhishek', 'Rahul', 'Deepak', 'Saurabh', 'Vikram', 'Akash', 'Omkar'
  ];

  const LAST_NAMES = [
    'Sharma', 'Verma', 'Patel', 'Reddy', 'Nair', 'Gupta', 'Singh', 'Kumar', 'Joshi', 'Kulkarni',
    'Deshmukh', 'Mehta', 'Iyer', 'Menon', 'Rao', 'Choudhary', 'Agarwal', 'Bansal', 'Mishra', 'Tiwari',
    'Saxena', 'Malhotra', 'Kapoor', 'Bose', 'Das', 'Sen', 'Pillai', 'Jain', 'Thakur', 'Yadav'
  ];

  const BRANCHES = ['CSE', 'ECE', 'ME', 'CE', 'EE', 'IT'];
  const YEARS = [
    { label: '1st Year', prefix: '26' },
    { label: '2nd Year', prefix: '25' },
    { label: '3rd Year', prefix: '24' },
    { label: '4th Year', prefix: '23' }
  ];
  const HOSTEL_BLOCKS = ['A', 'B', 'C', 'D'];

  /**
   * Simple deterministic pseudo-random generator (Mulberry32) so all 500 students
   * and their monthly payment history remain predictable on initial seed.
   */
  function createRng(seed) {
    let state = seed >>> 0;
    return function next() {
      state += 0x6d2b79f5;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generateInitialStudents(count = 500) {
    const rng = createRng(20261207);
    const students = [];
    const branchCounters = {};

    for (let i = 0; i < count; i++) {
      const yearObj = YEARS[i % YEARS.length];
      const branch = BRANCHES[Math.floor(i / YEARS.length) % BRANCHES.length];
      const counterKey = `${yearObj.prefix}-${branch}`;
      branchCounters[counterKey] = (branchCounters[counterKey] || 0) + 1;

      const seq = String(branchCounters[counterKey]).padStart(3, '0');
      const rollNumber = `${yearObj.prefix}${branch}${seq}`;

      const firstName = FIRST_NAMES[(i * 7 + Math.floor(rng() * 5)) % FIRST_NAMES.length];
      const lastName = LAST_NAMES[(i * 11 + Math.floor(rng() * 7)) % LAST_NAMES.length];
      const name = `${firstName} ${lastName}`;

      const block = HOSTEL_BLOCKS[i % HOSTEL_BLOCKS.length];
      const floor = 1 + (Math.floor(i / 40) % 4);
      const roomNum = String(1 + (i % 35)).padStart(2, '0');
      const roomNumber = `${block}-${floor}${roomNum}`;

      const records = {};
      BILLING_MONTHS.forEach((month, mIndex) => {
        // Older months have higher paid ratio; current month (Dec 2026) has ~72% paid
        const paidProbability = mIndex < 4 ? 0.92 : mIndex === 4 ? 0.84 : 0.72;
        const isPaid = rng() < paidProbability;
        const day = String(1 + Math.floor(rng() * 18)).padStart(2, '0');
        const paidDate = isPaid ? `${month.key}-${day}` : null;
        const receiptNo = isPaid
          ? `MR-${month.key.replace('-', '')}-${String(1001 + i).slice(-4)}`
          : null;

        records[month.key] = {
          amount: month.standardFee,
          status: isPaid ? 'Paid' : 'Pending',
          paidDate,
          receiptNo
        };
      });

      students.push({
        id: `STU-${String(i + 1).padStart(4, '0')}`,
        rollNumber,
        name,
        branch,
        year: yearObj.label,
        roomNumber,
        monthlyFee: 4000,
        records
      });
    }

    return students;
  }

  global.MessData = {
    BILLING_MONTHS,
    generateInitialStudents
  };
})(window);
