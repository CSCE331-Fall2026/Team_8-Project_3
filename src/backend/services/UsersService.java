package services;

import java.sql.SQLException;
import java.util.*;

import models.*;
import repository.UsersRepository;

public class UsersService {
    private final UsersRepository usersRepository;

    public UsersService(UsersRepository usersRepository) {
        this.usersRepository = usersRepository;
    }

    public User createUser(CreateUserRequest request, String firebaseId, String email) throws SQLException {
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Account has no email");
        }
        if (email.length() > 50) {
            throw new IllegalArgumentException("Email must be 50 characters or less");
        }
        UserRole userRole = validateUserRequest(request);
        if (usersRepository.getUserByFirebaseId(firebaseId) != null) {
            throw new IllegalStateException("Account already exists");
        }
        try {
            return usersRepository.createUser(userRole, request, firebaseId, email);
        } catch (SQLException e) {
            if ("23505".equals(e.getSQLState())) {
                throw new IllegalArgumentException("Email is already in use");
            }
            throw e;
        }
    }

    public User getUserById(int id) throws SQLException {
        return usersRepository.getUserById(id);
    }

    public User getUserByFirebaseId(String firebaseId) throws SQLException {
        return usersRepository.getUserByFirebaseId(firebaseId);
    }

    // Cashier lookup: email, phone, or customer id. Staff accounts are not returned.
    public User lookupCustomer(String query) throws SQLException {
        if (query == null || query.isBlank()) {
            throw new IllegalArgumentException("Enter an email, phone number, or customer id");
        }
        String q = query.trim();
        if (q.contains("@")) {
            return usersRepository.getCustomerByEmail(q);
        }

        String digits = q.replaceAll("\\D", "");
        if (!digits.isEmpty() && digits.length() <= 9 && digits.equals(q)) {
            try {
                User user = usersRepository.getUserById(Integer.parseInt(digits));
                if (user != null && user.userRole() == UserRole.CUSTOMER) {
                    return user;
                }
            } catch (NumberFormatException ignored) {
                // Not a customer id; try the phone number below.
            }
        }
        if (digits.isEmpty()) {
            return null;
        }
        List<User> matches = usersRepository.getCustomersByPhoneDigits(digits);
        if (matches.size() > 1) {
            throw new IllegalArgumentException("Multiple customers share that phone number");
        }
        return matches.isEmpty() ? null : matches.get(0);
    }

    public User updateUser(int id, CreateUserRequest request) throws SQLException {
        UserRole userRole = validateUserRequest(request);
        return usersRepository.updateUser(id, userRole, request);
    }

    public boolean deleteUser(int id) throws SQLException {
        return usersRepository.softDeleteUser(id);
    }

    // Helpers
    private UserRole validateUserRequest(CreateUserRequest request) {
        requireText(request.firstName(), "First name", 50);
        requireText(request.lastName(), "Last name", 50);
        if (request.phoneNumber() != null && request.phoneNumber().length() > 16) {
            throw new IllegalArgumentException("Phone number must be 16 characters or less");
        }

        UserRole userRole = UserRole.fromDb(request.userRole());
        if (userRole == null) {
            throw new IllegalArgumentException("Invalid or missing user role: " + request.userRole());
        }
        return userRole;
    }

    private void requireText(String value, String field, int maxLength) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(field + " is required");
        }
        if (value.length() > maxLength) {
            throw new IllegalArgumentException(field + " must be " + maxLength + " characters or less");
        }
    }
}