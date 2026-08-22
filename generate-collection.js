// generate-collection.js
// Run this once: node generate-collection.js
// It writes the Postman collection JSON to disk.

const fs = require('fs');

function makeTest(assertions) {
  return [{
    listen: 'test',
    script: { exec: assertions, type: 'text/javascript' }
  }];
}

const collection = {
  info: {
    name: 'Library Management System',
    _postman_id: 'lms-collection-v1',
    description: [
      'Complete API collection for the Library Management System.\n',
      'Recommended test order:\n',
      '1. Create Book  -> bookId auto-saved to environment\n',
      '2. Create Member -> memberId auto-saved\n',
      '3. Issue Book   -> borrowId auto-saved\n',
      '4. Verify availableCopies decreased (Get Single Book)\n',
      '5. Return Book  -> status becomes RETURNED\n',
      '6. Verify availableCopies restored\n',
      '7. Run negative tests'
    ].join(''),
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'
  },

  item: [
    // ────────────────────────────────── BOOKS ──────────────────────────────────
    {
      name: '📖 Books',
      item: [
        {
          name: 'Create Book',
          event: makeTest([
            "pm.test('Status 201', () => pm.response.to.have.status(201));",
            "pm.test('success true', () => pm.expect(pm.response.json().success).to.eql(true));",
            "pm.test('Has _id', () => pm.expect(pm.response.json().data).to.have.property('_id'));",
            "const j = pm.response.json();",
            "if (j.data && j.data._id) {",
            "  pm.environment.set('bookId', j.data._id);",
            "  console.log('bookId saved:', j.data._id);",
            "}"
          ]),
          request: {
            method: 'POST',
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: {
              mode: 'raw',
              raw: JSON.stringify({
                title: 'Clean Code',
                author: 'Robert C. Martin',
                isbn: '9780132350884',
                category: 'Programming',
                publishedYear: 2008,
                totalCopies: 5
              }, null, 2)
            },
            url: { raw: '{{baseUrl}}/books', host: ['{{baseUrl}}'], path: ['books'] }
          }
        },

        {
          name: 'Create Book 2 (JavaScript)',
          event: makeTest([
            "pm.test('Status 201', () => pm.response.to.have.status(201));",
            "const j = pm.response.json();",
            "if (j.data && j.data._id) { pm.environment.set('bookId2', j.data._id); }"
          ]),
          request: {
            method: 'POST',
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: {
              mode: 'raw',
              raw: JSON.stringify({
                title: 'JavaScript: The Good Parts',
                author: 'Douglas Crockford',
                isbn: '9780596517748',
                category: 'Programming',
                publishedYear: 2008,
                totalCopies: 3
              }, null, 2)
            },
            url: { raw: '{{baseUrl}}/books', host: ['{{baseUrl}}'], path: ['books'] }
          }
        },

        {
          name: 'Create Book 3 (Pragmatic Programmer)',
          event: makeTest([
            "pm.test('Status 201', () => pm.response.to.have.status(201));"
          ]),
          request: {
            method: 'POST',
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: {
              mode: 'raw',
              raw: JSON.stringify({
                title: 'The Pragmatic Programmer',
                author: 'David Thomas',
                isbn: '9780135957059',
                category: 'Programming',
                publishedYear: 2019,
                totalCopies: 4
              }, null, 2)
            },
            url: { raw: '{{baseUrl}}/books', host: ['{{baseUrl}}'], path: ['books'] }
          }
        },

        {
          name: 'Get All Books',
          event: makeTest([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
            "pm.test('Has pagination', () => {",
            "  const j = pm.response.json();",
            "  pm.expect(j.data).to.have.property('pagination');",
            "  pm.expect(j.data).to.have.property('books');",
            "});"
          ]),
          request: { method: 'GET', url: { raw: '{{baseUrl}}/books', host: ['{{baseUrl}}'], path: ['books'] } }
        },

        {
          name: 'Search Books by Title',
          request: { method: 'GET', url: { raw: '{{baseUrl}}/books?search=clean', host: ['{{baseUrl}}'], path: ['books'], query: [{ key: 'search', value: 'clean' }] } }
        },

        {
          name: 'Filter by Author',
          request: { method: 'GET', url: { raw: '{{baseUrl}}/books?author=Robert', host: ['{{baseUrl}}'], path: ['books'], query: [{ key: 'author', value: 'Robert' }] } }
        },

        {
          name: 'Filter by Category',
          request: { method: 'GET', url: { raw: '{{baseUrl}}/books?category=Programming', host: ['{{baseUrl}}'], path: ['books'], query: [{ key: 'category', value: 'Programming' }] } }
        },

        {
          name: 'Paginated Books (page=1, limit=2)',
          request: { method: 'GET', url: { raw: '{{baseUrl}}/books?page=1&limit=2', host: ['{{baseUrl}}'], path: ['books'], query: [{ key: 'page', value: '1' }, { key: 'limit', value: '2' }] } }
        },

        {
          name: 'Get Single Book',
          event: makeTest([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
            "pm.test('Has availableCopies', () => pm.expect(pm.response.json().data).to.have.property('availableCopies'));"
          ]),
          request: { method: 'GET', url: { raw: '{{baseUrl}}/books/{{bookId}}', host: ['{{baseUrl}}'], path: ['books', '{{bookId}}'] } }
        },

        {
          name: 'Update Book',
          event: makeTest([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
            "pm.test('totalCopies updated to 7', () => pm.expect(pm.response.json().data.totalCopies).to.eql(7));"
          ]),
          request: {
            method: 'PATCH',
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: { mode: 'raw', raw: JSON.stringify({ totalCopies: 7 }, null, 2) },
            url: { raw: '{{baseUrl}}/books/{{bookId}}', host: ['{{baseUrl}}'], path: ['books', '{{bookId}}'] }
          }
        },

        {
          name: 'Book Borrowing History',
          request: { method: 'GET', url: { raw: '{{baseUrl}}/books/{{bookId}}/borrowings', host: ['{{baseUrl}}'], path: ['books', '{{bookId}}', 'borrowings'] } }
        },

        {
          name: 'Delete Book 2',
          event: makeTest(["pm.test('Status 200', () => pm.response.to.have.status(200));"]),
          request: { method: 'DELETE', url: { raw: '{{baseUrl}}/books/{{bookId2}}', host: ['{{baseUrl}}'], path: ['books', '{{bookId2}}'] } }
        },

        // Negative tests
        {
          name: 'NEGATIVE - Missing Required Fields',
          event: makeTest([
            "pm.test('Status 400', () => pm.response.to.have.status(400));",
            "pm.test('success false', () => pm.expect(pm.response.json().success).to.eql(false));"
          ]),
          request: {
            method: 'POST',
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: { mode: 'raw', raw: JSON.stringify({ title: '', totalCopies: -5 }, null, 2) },
            url: { raw: '{{baseUrl}}/books', host: ['{{baseUrl}}'], path: ['books'] }
          }
        },

        {
          name: 'NEGATIVE - Duplicate ISBN',
          event: makeTest(["pm.test('Status 409', () => pm.response.to.have.status(409));"]),
          request: {
            method: 'POST',
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: { mode: 'raw', raw: JSON.stringify({ title: 'Duplicate Book', author: 'Someone', isbn: '9780132350884', totalCopies: 2 }, null, 2) },
            url: { raw: '{{baseUrl}}/books', host: ['{{baseUrl}}'], path: ['books'] }
          }
        },

        {
          name: 'NEGATIVE - Book Not Found (valid ObjectId format)',
          event: makeTest(["pm.test('Status 404', () => pm.response.to.have.status(404));"]),
          request: { method: 'GET', url: { raw: '{{baseUrl}}/books/66aaaaaaaaaaaaaaaaaaaaaa', host: ['{{baseUrl}}'], path: ['books', '66aaaaaaaaaaaaaaaaaaaaaa'] } }
        },

        {
          name: 'NEGATIVE - Invalid ObjectId Format',
          event: makeTest(["pm.test('Status 400', () => pm.response.to.have.status(400));"]),
          request: { method: 'GET', url: { raw: '{{baseUrl}}/books/not-a-valid-id', host: ['{{baseUrl}}'], path: ['books', 'not-a-valid-id'] } }
        }
      ]
    },

    // ────────────────────────────────── MEMBERS ─────────────────────────────────
    {
      name: '👤 Members',
      item: [
        {
          name: 'Create Member',
          event: makeTest([
            "pm.test('Status 201', () => pm.response.to.have.status(201));",
            "pm.test('membershipId auto-generated', () => pm.expect(pm.response.json().data.membershipId).to.match(/^LIB-/));",
            "const j = pm.response.json();",
            "if (j.data && j.data._id) {",
            "  pm.environment.set('memberId', j.data._id);",
            "  console.log('memberId saved:', j.data._id);",
            "}"
          ]),
          request: {
            method: 'POST',
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: { mode: 'raw', raw: JSON.stringify({ name: 'Rahul Sharma', email: 'rahul@example.com', phone: '9876543210' }, null, 2) },
            url: { raw: '{{baseUrl}}/members', host: ['{{baseUrl}}'], path: ['members'] }
          }
        },

        {
          name: 'Create Member 2',
          event: makeTest([
            "pm.test('Status 201', () => pm.response.to.have.status(201));",
            "const j = pm.response.json();",
            "if (j.data && j.data._id) { pm.environment.set('memberId2', j.data._id); }"
          ]),
          request: {
            method: 'POST',
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: { mode: 'raw', raw: JSON.stringify({ name: 'Priya Patel', email: 'priya@example.com', phone: '9123456789' }, null, 2) },
            url: { raw: '{{baseUrl}}/members', host: ['{{baseUrl}}'], path: ['members'] }
          }
        },

        {
          name: 'Get All Members',
          event: makeTest([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
            "pm.test('Returns array', () => pm.expect(pm.response.json().data).to.be.an('array'));"
          ]),
          request: { method: 'GET', url: { raw: '{{baseUrl}}/members', host: ['{{baseUrl}}'], path: ['members'] } }
        },

        {
          name: 'Get Single Member',
          event: makeTest([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
            "pm.test('Has membershipId', () => pm.expect(pm.response.json().data).to.have.property('membershipId'));",
            "pm.test('Has active flag', () => pm.expect(pm.response.json().data).to.have.property('active'));"
          ]),
          request: { method: 'GET', url: { raw: '{{baseUrl}}/members/{{memberId}}', host: ['{{baseUrl}}'], path: ['members', '{{memberId}}'] } }
        },

        {
          name: 'Update Member',
          event: makeTest(["pm.test('Status 200', () => pm.response.to.have.status(200));"]),
          request: {
            method: 'PATCH',
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: { mode: 'raw', raw: JSON.stringify({ phone: '9999999999' }, null, 2) },
            url: { raw: '{{baseUrl}}/members/{{memberId}}', host: ['{{baseUrl}}'], path: ['members', '{{memberId}}'] }
          }
        },

        {
          name: 'Member Borrowing History',
          request: { method: 'GET', url: { raw: '{{baseUrl}}/members/{{memberId}}/borrowings', host: ['{{baseUrl}}'], path: ['members', '{{memberId}}', 'borrowings'] } }
        },

        {
          name: 'Delete Member 2',
          event: makeTest(["pm.test('Status 200', () => pm.response.to.have.status(200));"]),
          request: { method: 'DELETE', url: { raw: '{{baseUrl}}/members/{{memberId2}}', host: ['{{baseUrl}}'], path: ['members', '{{memberId2}}'] } }
        },

        {
          name: 'NEGATIVE - Duplicate Email',
          event: makeTest(["pm.test('Status 409', () => pm.response.to.have.status(409));"]),
          request: {
            method: 'POST',
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: { mode: 'raw', raw: JSON.stringify({ name: 'Another Rahul', email: 'rahul@example.com', phone: '0000000000' }, null, 2) },
            url: { raw: '{{baseUrl}}/members', host: ['{{baseUrl}}'], path: ['members'] }
          }
        },

        {
          name: 'NEGATIVE - Member Not Found',
          event: makeTest(["pm.test('Status 404', () => pm.response.to.have.status(404));"]),
          request: { method: 'GET', url: { raw: '{{baseUrl}}/members/66aaaaaaaaaaaaaaaaaaaaaa', host: ['{{baseUrl}}'], path: ['members', '66aaaaaaaaaaaaaaaaaaaaaa'] } }
        }
      ]
    },

    // ────────────────────────────────── BORROWING ───────────────────────────────
    {
      name: '📋 Borrowing',
      item: [
        {
          name: 'Issue Book',
          event: makeTest([
            "pm.test('Status 201', () => pm.response.to.have.status(201));",
            "pm.test('Book is populated with title', () => pm.expect(pm.response.json().data.book).to.have.property('title'));",
            "pm.test('Member is populated with name', () => pm.expect(pm.response.json().data.member).to.have.property('name'));",
            "pm.test('Status is BORROWED', () => pm.expect(pm.response.json().data.status).to.eql('BORROWED'));",
            "pm.test('dueDate is 14 days after issuedAt', () => {",
            "  const j = pm.response.json();",
            "  const diffDays = Math.round((new Date(j.data.dueDate) - new Date(j.data.issuedAt)) / 86400000);",
            "  pm.expect(diffDays).to.eql(14);",
            "});",
            "const j = pm.response.json();",
            "if (j.data && j.data._id) {",
            "  pm.environment.set('borrowId', j.data._id);",
            "  console.log('borrowId saved:', j.data._id);",
            "}"
          ]),
          request: {
            method: 'POST',
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: { mode: 'raw', raw: JSON.stringify({ bookId: '{{bookId}}', memberId: '{{memberId}}' }, null, 2) },
            url: { raw: '{{baseUrl}}/borrow', host: ['{{baseUrl}}'], path: ['borrow'] }
          }
        },

        {
          name: 'Get All Borrow Records',
          event: makeTest(["pm.test('Status 200', () => pm.response.to.have.status(200));"]),
          request: { method: 'GET', url: { raw: '{{baseUrl}}/borrow', host: ['{{baseUrl}}'], path: ['borrow'] } }
        },

        {
          name: 'Currently Borrowed (status=BORROWED)',
          event: makeTest([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
            "pm.test('All records are BORROWED', () => {",
            "  pm.response.json().data.forEach(r => pm.expect(r.status).to.eql('BORROWED'));",
            "});"
          ]),
          request: { method: 'GET', url: { raw: '{{baseUrl}}/borrow?status=BORROWED', host: ['{{baseUrl}}'], path: ['borrow'], query: [{ key: 'status', value: 'BORROWED' }] } }
        },

        {
          name: 'Returned Books (status=RETURNED)',
          request: { method: 'GET', url: { raw: '{{baseUrl}}/borrow?status=RETURNED', host: ['{{baseUrl}}'], path: ['borrow'], query: [{ key: 'status', value: 'RETURNED' }] } }
        },

        {
          name: 'Overdue Records',
          request: { method: 'GET', url: { raw: '{{baseUrl}}/borrow/overdue', host: ['{{baseUrl}}'], path: ['borrow', 'overdue'] } }
        },

        {
          name: 'Return Book',
          event: makeTest([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
            "pm.test('Status is now RETURNED', () => pm.expect(pm.response.json().data.status).to.eql('RETURNED'));",
            "pm.test('returnedAt is set', () => pm.expect(pm.response.json().data.returnedAt).to.not.eql(null));"
          ]),
          request: { method: 'PATCH', url: { raw: '{{baseUrl}}/borrow/{{borrowId}}/return', host: ['{{baseUrl}}'], path: ['borrow', '{{borrowId}}', 'return'] } }
        },

        {
          name: 'NEGATIVE - Duplicate Active Borrow',
          event: makeTest([
            "pm.test('Status 400', () => pm.response.to.have.status(400));",
            "pm.test('success false', () => pm.expect(pm.response.json().success).to.eql(false));"
          ]),
          request: {
            method: 'POST',
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: { mode: 'raw', raw: JSON.stringify({ bookId: '{{bookId}}', memberId: '{{memberId}}' }, null, 2) },
            url: { raw: '{{baseUrl}}/borrow', host: ['{{baseUrl}}'], path: ['borrow'], description: 'Run while the same book is already borrowed — expects 400' }
          }
        },

        {
          name: 'NEGATIVE - Double Return',
          event: makeTest([
            "pm.test('Status 400', () => pm.response.to.have.status(400));",
            "pm.test('success false', () => pm.expect(pm.response.json().success).to.eql(false));"
          ]),
          request: { method: 'PATCH', url: { raw: '{{baseUrl}}/borrow/{{borrowId}}/return', host: ['{{baseUrl}}'], path: ['borrow', '{{borrowId}}', 'return'] } }
        },

        {
          name: 'NEGATIVE - Non-Existent Book',
          event: makeTest(["pm.test('Status 404', () => pm.response.to.have.status(404));"]),
          request: {
            method: 'POST',
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: { mode: 'raw', raw: JSON.stringify({ bookId: '66aaaaaaaaaaaaaaaaaaaaaa', memberId: '{{memberId}}' }, null, 2) },
            url: { raw: '{{baseUrl}}/borrow', host: ['{{baseUrl}}'], path: ['borrow'] }
          }
        },

        {
          name: 'NEGATIVE - Inactive Member',
          event: makeTest([
            "pm.test('Status 400', () => pm.response.to.have.status(400));",
            "pm.test('Inactive message', () => pm.expect(pm.response.json().message).to.include('Inactive'));"
          ]),
          request: {
            method: 'POST',
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: { mode: 'raw', raw: JSON.stringify({ bookId: '{{bookId}}', memberId: '{{inactiveMemberId}}' }, null, 2) },
            url: { raw: '{{baseUrl}}/borrow', host: ['{{baseUrl}}'], path: ['borrow'], description: 'Set inactiveMemberId in your environment — a member with active=false' }
          }
        }
      ]
    },

    // ────────────────────────────────── STATISTICS ──────────────────────────────
    {
      name: '📊 Statistics',
      item: [
        {
          name: 'Library Stats',
          event: makeTest([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
            "pm.test('All stat fields present', () => {",
            "  const d = pm.response.json().data;",
            "  ['totalBooks','totalCopies','availableCopies','borrowedCopies',",
            "   'totalMembers','activeMembers','currentlyBorrowed','overdueBooks']",
            "    .forEach(k => pm.expect(d).to.have.property(k));",
            "});",
            "pm.test('Copy totals balance', () => {",
            "  const d = pm.response.json().data;",
            "  pm.expect(d.availableCopies + d.borrowedCopies).to.eql(d.totalCopies);",
            "});"
          ]),
          request: { method: 'GET', url: { raw: '{{baseUrl}}/library/stats', host: ['{{baseUrl}}'], path: ['library', 'stats'] } }
        },

        {
          name: 'Popular Books (Bonus)',
          event: makeTest([
            "pm.test('Status 200', () => pm.response.to.have.status(200));",
            "pm.test('Each entry has borrowCount and book', () => {",
            "  pm.response.json().data.forEach(e => {",
            "    pm.expect(e).to.have.property('borrowCount');",
            "    pm.expect(e).to.have.property('book');",
            "  });",
            "});"
          ]),
          request: { method: 'GET', url: { raw: '{{baseUrl}}/library/popular-books', host: ['{{baseUrl}}'], path: ['library', 'popular-books'] } }
        }
      ]
    }
  ],

  variable: []
};

fs.writeFileSync(
  'Library Management System.postman_collection.json',
  JSON.stringify(collection, null, 2)
);

console.log('✅ Postman collection created successfully.');
console.log('File: Library Management System.postman_collection.json');
