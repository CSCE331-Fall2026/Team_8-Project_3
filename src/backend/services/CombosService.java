package services;

import models.Combo;
import models.UpdateComboRequest;
import repository.CombosRepository;

import java.sql.SQLException;
import java.util.List;

public class CombosService {
    private final CombosRepository comboRepository;

    public CombosService(CombosRepository comboRepository) {
        this.comboRepository = comboRepository;
    }

    public List<Combo> getCombos() throws SQLException {
        return comboRepository.getCombos();
    }

    public Combo getComboByID(int id) throws SQLException {
        return comboRepository.getComboByID(id);
    }

    public Combo updateCombo(int id, UpdateComboRequest request) throws SQLException {
        if (request.comboPrice() != null && request.comboPrice() < 0) {
            throw new IllegalArgumentException("Combo price cannot be negative");
        }
        if (request.rewardsCost() != null && request.rewardsCost() < 0) {
            throw new IllegalArgumentException("Rewards cost cannot be negative");
        }
        return comboRepository.updateCombo(id, request);
    }
}