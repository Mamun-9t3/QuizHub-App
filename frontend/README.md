# QuizHub frontend

Express serves these HTML pages and the API from the same origin. See the [project setup guide](../README.md).

Bootstrap supplies the responsive quiz grid, progress bar and history table. Custom CSS styles the pages and handles entrance and hover effects. jQuery loads quiz data, handles student interactions and animates question changes. The browser's reduced-motion preference disables those animations. Bootstrap and jQuery load from jsDelivr, so the browser needs internet access for those assets.

The student pages list published quizzes, submit answers to the API and display results and attempt history. The admin pages create, publish, unpublish and delete quizzes.
