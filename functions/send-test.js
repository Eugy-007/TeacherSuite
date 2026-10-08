const admin = require('firebase-admin');

// Initialize with default application credentials (assumes user is logged in via gcloud or we can use the default project)
admin.initializeApp({
  projectId: 'my-school-system-de2e7'
});

const token = 'dsZz3VseKu8XvQIlpBryy0:APA91bH43WyyypYNEf0J8RPCs7zeqfdozwnOu40bILkmV8gS4FPwOym50f40WH6Z7xSQJgYarGpDDgxIcdBM3pWqw9PqSNOQCK0iMCaGRls9gyvjm1fMfHc';

const message = {
  notification: {
    title: 'Hello from Node!',
    body: 'This is a test notification.'
  },
  data: {
    actionType: 'test_action'
  },
  token: token
};

admin.messaging().send(message)
  .then((response) => {
    console.log('Successfully sent message:', response);
  })
  .catch((error) => {
    console.log('Error sending message:', error);
  });
