import re

with open("components/StudentPortal.tsx", "r") as f:
    content = f.read()

# 1. Fix handleJoin finally block
content = content.replace("""    } catch (err: any) {
      if (err.message?.includes('offline')) {
        setError("Network error: Please check your internet connection and try again.");
      } else {
        setError("Failed to join: " + err.message);
      }
    }
    setIsJoining(false);""", """    } catch (err: any) {
      if (err.message?.includes('offline')) {
        setError("Network error: Please check your internet connection and try again.");
      } else {
        setError("Failed to join: " + err.message);
      }
    } finally {
      setIsJoining(false);
    }""")

# 2. Replace all `await setDoc(` with `setDoc(` and append `.catch(err => console.error("Firebase write error:", err))`
content = content.replace("""          await setDoc(doc(db, 'student_profiles', profileStats.id), {
             homework: arrayUnion(targetPin.toUpperCase())
           }, { merge: true });""", """          setDoc(doc(db, 'student_profiles', profileStats.id), {
             homework: arrayUnion(targetPin.toUpperCase())
           }, { merge: true }).catch(e => console.error(e));""")

content = content.replace("""        await setDoc(quizRef, {
          students: {
            [actualKey]: newProgress
          }
        }, { merge: true });""", """        setDoc(quizRef, {
          students: {
            [actualKey]: newProgress
          }
        }, { merge: true }).catch(e => console.error(e));""")

content = content.replace("""        await setDoc(quizRef, {
          students: {
            [actualKey]: updateData
          }
        }, { merge: true });""", """        setDoc(quizRef, {
          students: {
            [actualKey]: updateData
          }
        }, { merge: true }).catch(e => console.error(e));""")

content = content.replace("""      await setDoc(quizRef, {
        students: {
          [actualName]: updateData
        }
      }, { merge: true });""", """      setDoc(quizRef, {
        students: {
          [actualName]: updateData
        }
      }, { merge: true }).catch(e => console.error(e));""")

content = content.replace("""              await setDoc(quizRef, {
                students: {
                  [actualName]: {
                    completed: true,
                    score: score
                  }
                }
              }, { merge: true });""", """              setDoc(quizRef, {
                students: {
                  [actualName]: {
                    completed: true,
                    score: score
                  }
                }
              }, { merge: true }).catch(e => console.error(e));""")

content = content.replace("""              await setDoc(doc(db, 'student_profiles', authUser?.uid!), {
                   id: authUser.uid, name: profileStats?.name || name, avatar: actualAvatar,
                   totalPoints: increment(newTotalPoints),
                   pointBalance: increment(newTotalPoints),
                   quizzesCompleted: increment(1),
                   history: arrayUnion({ quizId: pin, topic: quizState.topic || 'Quiz', score, totalQuestions: quizState.questions.length, points: newTotalPoints, completedAt: Date.now(), questions: quizState.questions, studentAnswers: finalAnswers })
                }, { merge: true }).catch(console.error);""", """              setDoc(doc(db, 'student_profiles', authUser?.uid!), {
                   id: authUser.uid, name: profileStats?.name || name, avatar: actualAvatar,
                   totalPoints: increment(newTotalPoints),
                   pointBalance: increment(newTotalPoints),
                   quizzesCompleted: increment(1),
                   history: arrayUnion({ quizId: pin, topic: quizState.topic || 'Quiz', score, totalQuestions: quizState.questions.length, points: newTotalPoints, completedAt: Date.now(), questions: quizState.questions, studentAnswers: finalAnswers })
                }, { merge: true }).catch(console.error);""")

content = content.replace("""      await setDoc(quizRef, {
        students: {
          [actualName]: {
            reaction: emoji,
            reactionTs: Date.now()
          }
        }
      }, { merge: true });""", """      setDoc(quizRef, {
        students: {
          [actualName]: {
            reaction: emoji,
            reactionTs: Date.now()
          }
        }
      }, { merge: true }).catch(e => console.error(e));""")


with open("components/StudentPortal.tsx", "w") as f:
    f.write(content)
print("done")
