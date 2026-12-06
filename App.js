import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  Alert,
} from 'react-native';

// Use your Mac's current Wi-Fi IP address.
// Your iPhone and Mac must be connected to the same Wi-Fi network.
const API_URL = 'http://10.104.5.71:5001';
const DEMO_STUDENT_ID = 1001;

export default function App() {
  const [activeTab, setActiveTab] = useState('Home');
  const [activeMeal, setActiveMeal] = useState('Breakfast');
  const [menuItems, setMenuItems] = useState([]);
  const [ratings, setRatings] = useState({});
  const [stats, setStats] = useState({});
  const [reviewTexts, setReviewTexts] = useState({});
  const [reviews, setReviews] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [services, setServices] = useState([]);
  const [followedServices, setFollowedServices] = useState([]);
  const [serviceAlert, setServiceAlert] = useState('');
  const [loadingMenu, setLoadingMenu] = useState(false);

  // Load the selected meal from SQLite through Flask.
  useEffect(() => {
    let isCurrent = true;

    async function loadMenu() {
      setLoadingMenu(true);
      try {
        const response = await fetch(
          `${API_URL}/menu/${encodeURIComponent(activeMeal)}`
        );
        if (!response.ok) throw new Error('Could not load the dining menu.');
        const data = await response.json();
        if (isCurrent) setMenuItems(data);
      } catch (error) {
        if (isCurrent) {
          Alert.alert(
            'Connection problem',
            `${error.message}\n\nMake sure Flask is running and your phone is on the same Wi-Fi as your Mac.`
          );
        }
      } finally {
        if (isCurrent) setLoadingMenu(false);
      }
    }

    loadMenu();
    return () => {
      isCurrent = false;
    };
  }, [activeMeal]);

  // Load service status from the database.
  useEffect(() => {
    loadServices();
    loadFollowedServices();
  }, []);

  // Whenever menu items load, retrieve their saved statistics and reviews.
  useEffect(() => {
    if (menuItems.length > 0) {
      loadMenuDetails(menuItems);
    } else {
      setReviews([]);
    }
  }, [menuItems]);

  async function loadServices() {
    try {
      const response = await fetch(`${API_URL}/services`);
      if (!response.ok) throw new Error('Could not load campus services.');
      const data = await response.json();
      setServices(data);
    } catch (error) {
      Alert.alert('Services unavailable', error.message);
    }
  }

  async function loadFollowedServices() {
    try {
      const response = await fetch(`${API_URL}/follow/${DEMO_STUDENT_ID}`);
      if (!response.ok) return;
      const data = await response.json();
      setFollowedServices(data.map(item => item.service_id));
    } catch (error) {
      // Following still works for the current session if this endpoint
      // has not yet been added to the backend.
    }
  }

  async function loadMenuDetails(items) {
    try {
      const statsResults = await Promise.all(
        items.map(async item => {
          const response = await fetch(`${API_URL}/stats/${item.id}`);
          if (!response.ok) throw new Error('Could not load dining statistics.');
          return [item.id, await response.json()];
        })
      );

      const nextStats = {};
      statsResults.forEach(([id, value]) => {
        nextStats[id] = value;
      });
      setStats(previous => ({ ...previous, ...nextStats }));

      const reviewResults = await Promise.all(
        items.map(async item => {
          const response = await fetch(`${API_URL}/reviews/${item.id}`);
          if (!response.ok) throw new Error('Could not load student reviews.');
          const itemReviews = await response.json();
          return itemReviews.map(review => ({
            id: String(review.id),
            item: item.name,
            message: review.review_text,
          }));
        })
      );
      setReviews(reviewResults.flat());
    } catch (error) {
      Alert.alert('Dining data unavailable', error.message);
    }
  }

  const currentStats = menuItems.reduce(
    (summary, item) => {
      const itemStats = stats[item.id];
      if (itemStats && itemStats.total_ratings > 0) {
        summary.total += itemStats.total_ratings;
        summary.ratingPoints +=
          itemStats.average_rating * itemStats.total_ratings;
        summary.recommendationPoints +=
          (itemStats.recommendation_percentage / 100) *
          itemStats.total_ratings;
      }
      return summary;
    },
    { total: 0, ratingPoints: 0, recommendationPoints: 0 }
  );

  const average = currentStats.total
    ? (currentStats.ratingPoints / currentStats.total).toFixed(1)
    : '0.0';
  const recommended = currentStats.total
    ? Math.round(
        (currentStats.recommendationPoints / currentStats.total) * 100
      )
    : 0;

  async function submitRating(item, number) {
    try {
      const response = await fetch(`${API_URL}/ratings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item_id: item.id, rating: number }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save rating.');

      setRatings(previous => ({ ...previous, [item.id]: number }));

      const statsResponse = await fetch(`${API_URL}/stats/${item.id}`);
      if (!statsResponse.ok) throw new Error('Rating saved, but stats did not refresh.');
      const updatedStats = await statsResponse.json();
      setStats(previous => ({ ...previous, [item.id]: updatedStats }));
    } catch (error) {
      Alert.alert('Rating not saved', error.message);
    }
  }

  async function submitReview(item) {
    const message = (reviewTexts[item.id] || '').trim();
    if (!message) {
      Alert.alert('Missing review', 'Please write a review before submitting.');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item_id: item.id, review_text: message }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save review.');

      setReviewTexts(previous => ({ ...previous, [item.id]: '' }));
      const reviewsResponse = await fetch(`${API_URL}/reviews/${item.id}`);
      if (!reviewsResponse.ok) throw new Error('Review saved, but the list did not refresh.');
      const savedReviews = await reviewsResponse.json();
      const itemReviews = savedReviews.map(review => ({
        id: String(review.id),
        item: item.name,
        message: review.review_text,
      }));
      setReviews(previous => [
        ...previous.filter(review => review.item !== item.name),
        ...itemReviews,
      ]);
      Alert.alert('Review submitted', 'Your review was saved successfully.');
    } catch (error) {
      Alert.alert('Review not saved', error.message);
    }
  }
    function renderDining() {
    return (
      <>
        <Text style={styles.heading}>Today's Dining</Text>
        <Text style={styles.description}>
          Explore the menu and rate your cafeteria experience.
        </Text>

        <View style={styles.scoreCard}>
          <Text style={styles.scoreNumber}>★ {average}/5</Text>
          <Text style={styles.scoreLabel}>Overall dining score</Text>
          <Text style={styles.scoreLabel}>{recommended}% would recommend</Text>
          <Text style={styles.scoreLabel}>
            {currentStats.total} student ratings
          </Text>
        </View>

        <View style={styles.mealButtons}>
          {['Breakfast', 'Lunch', 'Dinner'].map(meal => (
            <TouchableOpacity
              key={meal}
              style={[
                styles.mealButton,
                activeMeal === meal && styles.selectedMeal,
              ]}
              onPress={() => setActiveMeal(meal)}
            >
              <Text
                style={[
                  styles.mealButtonText,
                  activeMeal === meal && styles.selectedMealText,
                ]}
              >
                {meal}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionTitle}>{activeMeal} Menu</Text>

        {loadingMenu ? (
          <Text style={styles.description}>Loading menu...</Text>
        ) : menuItems.length === 0 ? (
          <Text style={styles.description}>No menu items are available.</Text>
        ) : (
          menuItems.map(item => (
            <View style={styles.foodCard} key={item.id}>
              <Text style={styles.foodName}>{item.name}</Text>
              <Text style={styles.foodDescription}>{item.description}</Text>

              <Text style={styles.rateLabel}>Rate this food:</Text>
              <View style={styles.stars}>
                {[1, 2, 3, 4, 5].map(number => (
                  <TouchableOpacity
                    key={number}
                    onPress={() => submitRating(item, number)}
                  >
                    <Text
                      style={[
                        styles.star,
                        (ratings[item.id] || 0) >= number && styles.activeStar,
                      ]}
                    >
                      ★
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {ratings[item.id] ? (
                <Text style={styles.thankYou}>
                  Your latest rating: {ratings[item.id]}/5
                </Text>
              ) : null}

              <Text style={styles.foodDescription}>
                Average: {stats[item.id]?.average_rating ?? 0}/5
                {'  '}({stats[item.id]?.total_ratings ?? 0} ratings)
              </Text>

              <TextInput
                style={styles.reviewInput}
                placeholder="Write a short review..."
                value={reviewTexts[item.id] || ''}
                onChangeText={text =>
                  setReviewTexts(previous => ({ ...previous, [item.id]: text }))
                }
                multiline
              />

              <TouchableOpacity
                style={styles.reviewButton}
                onPress={() => submitReview(item)}
              >
                <Text style={styles.reviewButtonText}>Submit Review</Text>
              </TouchableOpacity>
            </View>
          ))
        )}

        <Text style={styles.sectionTitle}>Student Reviews</Text>
        {reviews.length === 0 ? (
          <Text style={styles.description}>
            No reviews yet. Be the first to share your experience!
          </Text>
        ) : (
          reviews.map(review => (
            <View style={styles.reviewCard} key={review.id}>
              <Text style={styles.foodName}>{review.item}</Text>
              <Text style={styles.foodDescription}>{review.message}</Text>
            </View>
          ))
        )}
      </>
    );
  }

  async function toggleFollow(service) {
    const isFollowing = followedServices.includes(service.id);
    try {
      const response = await fetch(`${API_URL}/follow`, {
        method: isFollowing ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id: DEMO_STUDENT_ID,
          service_id: service.id,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update follow status.');

      setFollowedServices(previous =>
        isFollowing
          ? previous.filter(id => id !== service.id)
          : [...previous, service.id]
      );
    } catch (error) {
      Alert.alert('Follow setting not saved', error.message);
    }
  }

  async function changeServiceStatus(service) {
    const newStatus = service.status === 'Open' ? 'Closed' : 'Open';
    try {
      const response = await fetch(`${API_URL}/services/${service.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update service.');

      setServices(previous =>
        previous.map(item =>
          item.id === service.id ? { ...item, status: newStatus } : item
        )
      );

      if (followedServices.includes(service.id)) {
        setServiceAlert(`${service.name} is now ${newStatus}!`);
      }
    } catch (error) {
      Alert.alert('Service update failed', error.message);
    }
  }

  function renderServices() {
    return (
      <>
        <Text style={styles.heading}>Campus Services</Text>
        <Text style={styles.description}>
          Check campus availability before making the trip.
        </Text>

        <TouchableOpacity
          style={styles.adminButton}
          onPress={() => setIsAdmin(!isAdmin)}
        >
          <Text style={styles.adminButtonText}>
            {isAdmin ? 'Exit Administrator Mode' : 'Enter Administrator Mode'}
          </Text>
        </TouchableOpacity>

        <View style={styles.adminInfo}>
          <Text style={styles.cardText}>
            {isAdmin
              ? 'Administrator mode is active. You can update service availability.'
              : 'Student mode: Follow services to receive in-app alerts.'}
          </Text>
        </View>

        {serviceAlert !== '' && (
          <View style={styles.alertCard}>
            <Text style={styles.alertText}>🔔 {serviceAlert}</Text>
            <TouchableOpacity onPress={() => setServiceAlert('')}>
              <Text style={styles.clearAlert}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        )}

        {services.map(service => (
          <View style={styles.serviceCard} key={service.id}>
            <Text style={styles.serviceName}>{service.name}</Text>
            <Text style={styles.cardText}>Hours: {service.hours}</Text>
            <Text
              style={[
                styles.serviceStatus,
                service.status === 'Open'
                  ? styles.openStatus
                  : styles.closedStatus,
              ]}
            >
              {service.status === 'Open' ? '🟢' : '🔴'} {service.status}
            </Text>

            {isAdmin ? (
              <TouchableOpacity
                style={styles.adminAction}
                onPress={() => changeServiceStatus(service)}
              >
                <Text style={styles.reviewButtonText}>
                  Change to {service.status === 'Open' ? 'Closed' : 'Open'}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.followButton}
                onPress={() => toggleFollow(service)}
              >
                <Text style={styles.followText}>
                  {followedServices.includes(service.id)
                    ? '✓ Following'
                    : '＋ Follow Service'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </>
    );
  }  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.logo}>Marauder Life</Text>
        <Text style={styles.subtitle}>Your campus, all in one place.</Text>
      </View>

      <ScrollView
        style={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {activeTab === 'Home' ? (
          <>
            <Text style={styles.heading}>Welcome, Marauder!</Text>
            <Text style={styles.description}>
              Everything happening at Central State University.
            </Text>

            <TouchableOpacity
              style={styles.card}
              onPress={() => setActiveTab('Dining')}
            >
              <Text style={styles.cardTitle}>Today's Dining</Text>
              <Text style={styles.cardText}>
                Explore today's menu and rate your food.
              </Text>
              <Text style={styles.highlight}>Tap to explore →</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.card}
              onPress={() => setActiveTab('Services')}
            >
              <Text style={styles.cardTitle}>Campus Services</Text>
              {services.map(service => (
                <Text style={styles.cardText} key={service.id}>
                  {service.name}: {service.status}
                </Text>
              ))}
              <Text style={styles.highlight}>Tap to explore →</Text>
            </TouchableOpacity>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Campus News</Text>
              <Text style={styles.cardText}>Welcome to Marauder Life!</Text>
              <Text style={styles.cardText}>
                Check here for campus announcements.
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Lost and Found</Text>
              <Text style={styles.cardText}>
                Looking for something? Check the lost and found board.
              </Text>
            </View>
          </>
        ) : activeTab === 'Dining' ? (
          renderDining()
        ) : activeTab === 'Services' ? (
          renderServices()
        ) : (
          <View style={styles.card}>
            <Text style={styles.heading}>{activeTab}</Text>
            <Text style={styles.description}>
              Welcome to the {activeTab} section of Marauder Life.
            </Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.navigation}>
        {['Home', 'Dining', 'Services', 'News', 'Lost'].map(tab => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(tab)}
            style={styles.navButton}
          >
            <Text
              style={[
                styles.navText,
                activeTab === tab && styles.activeText,
              ]}
            >
              {tab}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F5F5',
  },
  header: {
    backgroundColor: '#781F35',
    padding: 25,
    paddingTop: 35,
  },
  logo: {
    color: 'white',
    fontSize: 28,
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#F5DDE3',
    marginTop: 5,
  },
  content: {
    flex: 1,
    padding: 18,
  },
  heading: {
    fontSize: 23,
    fontWeight: 'bold',
    color: '#781F35',
    marginBottom: 8,
  },
  description: {
    color: '#666',
    marginBottom: 18,
    fontSize: 14,
  },
  card: {
    backgroundColor: 'white',
    padding: 18,
    borderRadius: 14,
    marginBottom: 15,
    elevation: 2,
  },
  cardTitle: {
    color: '#781F35',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  cardText: {
    fontSize: 14,
    color: '#444',
    marginBottom: 7,
  },
  highlight: {
    color: '#781F35',
    fontWeight: 'bold',
    marginTop: 8,
  },
  scoreCard: {
    backgroundColor: '#781F35',
    padding: 20,
    borderRadius: 14,
    marginBottom: 20,
    alignItems: 'center',
  },
  scoreNumber: {
    fontSize: 30,
    color: 'white',
    fontWeight: 'bold',
  },
  scoreLabel: {
    color: 'white',
    marginTop: 5,
  },
  mealButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  mealButton: {
    paddingVertical: 10,
    paddingHorizontal: 13,
    backgroundColor: 'white',
    borderRadius: 20,
  },
  selectedMeal: {
    backgroundColor: '#781F35',
  },
  mealButtonText: {
    color: '#781F35',
    fontWeight: 'bold',
  },
  selectedMealText: {
    color: 'white',
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#781F35',
    marginBottom: 12,
  },
  foodCard: {
    backgroundColor: 'white',
    padding: 17,
    borderRadius: 14,
    marginBottom: 15,
    elevation: 2,
  },
  foodName: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#781F35',
  },
  foodDescription: {
    color: '#666',
    marginTop: 5,
    marginBottom: 10,
  },
  rateLabel: {
    fontWeight: 'bold',
    color: '#444',
  },
  stars: {
    flexDirection: 'row',
    marginVertical: 8,
    gap: 12,
  },
  star: {
    fontSize: 30,
    color: '#CCCCCC',
  },
  activeStar: {
    color: '#D4A72C',
  },
  thankYou: {
    color: '#387A48',
    marginBottom: 10,
    fontWeight: 'bold',
  },  reviewInput: {
    backgroundColor: '#F7F5F5',
    borderRadius: 8,
    padding: 12,
    minHeight: 65,
    textAlignVertical: 'top',
    marginTop: 8,
  },
  reviewButton: {
    backgroundColor: '#781F35',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  reviewButtonText: {
    color: 'white',
    fontWeight: 'bold',
  },
  reviewCard: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  adminButton: {
    backgroundColor: '#781F35',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 15,
  },
  adminButtonText: {
    color: 'white',
    fontWeight: 'bold',
  },
  adminInfo: {
    backgroundColor: '#F0E7EA',
    padding: 12,
    borderRadius: 10,
    marginBottom: 15,
  },
  serviceCard: {
    backgroundColor: 'white',
    padding: 18,
    borderRadius: 14,
    marginBottom: 15,
    elevation: 2,
  },
  serviceName: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#781F35',
    marginBottom: 10,
  },
  serviceStatus: {
    fontSize: 16,
    fontWeight: 'bold',
    marginVertical: 10,
  },
  openStatus: {
    color: '#27834A',
  },
  closedStatus: {
    color: '#C0392B',
  },
  adminAction: {
    backgroundColor: '#781F35',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  followButton: {
    borderWidth: 1,
    borderColor: '#781F35',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  followText: {
    color: '#781F35',
    fontWeight: 'bold',
  },
  alertCard: {
    backgroundColor: '#FFF2CC',
    padding: 14,
    borderRadius: 10,
    marginBottom: 15,
  },
  alertText: {
    color: '#664D03',
    fontWeight: 'bold',
  },
  clearAlert: {
    color: '#781F35',
    marginTop: 8,
    fontWeight: 'bold',
  },
  navigation: {
    flexDirection: 'row',
    backgroundColor: 'white',
    paddingVertical: 15,
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: '#ddd',
  },
  navButton: {
    padding: 5,
  },
  navText: {
    fontSize: 11,
    color: '#777',
  },
  activeText: {
    color: '#781F35',
    fontWeight: 'bold',
  },
});